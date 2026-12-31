-- Idempotent, atomic AI submission persistence.
-- Mutating functions execute with the caller's JWT and validate membership
-- explicitly before writing. Each function call is one PostgreSQL transaction.

DO $$
BEGIN
  IF to_regclass('public.workspaces') IS NULL
    OR to_regclass('public.ai_conversations') IS NULL
    OR to_regprocedure('public.has_workspace_role(uuid,text[])') IS NULL THEN
    RAISE EXCEPTION 'AI idempotency migration prerequisites are missing.';
  END IF;
END;
$$;

CREATE TABLE IF NOT EXISTS public.ai_request_receipts (
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  operation TEXT NOT NULL CHECK (operation IN ('analyze', 'apply', 'confirm')),
  request_id UUID NOT NULL,
  request_hash TEXT NOT NULL CHECK (request_hash ~ '^[0-9a-f]{64}$'),
  response JSONB NULL,
  conversation_id UUID NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (workspace_id, operation, request_id),
  CONSTRAINT fk_ai_request_receipt_conversation_same_ws
    FOREIGN KEY (workspace_id, conversation_id)
    REFERENCES public.ai_conversations(workspace_id, id)
    ON DELETE CASCADE
);

ALTER TABLE public.ai_request_receipts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS ai_request_receipts_select_ws ON public.ai_request_receipts;
CREATE POLICY ai_request_receipts_select_ws ON public.ai_request_receipts
  FOR SELECT TO authenticated
  USING (public.is_workspace_member(workspace_id));

GRANT SELECT ON public.ai_request_receipts TO authenticated;
REVOKE INSERT, UPDATE, DELETE ON public.ai_request_receipts FROM authenticated;

CREATE OR REPLACE FUNCTION public.claim_ai_request(
  p_workspace_id UUID,
  p_operation TEXT,
  p_request_id UUID,
  p_request_hash TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_claimed UUID;
  v_existing_hash TEXT;
  v_response JSONB;
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_workspace_role(
    p_workspace_id,
    ARRAY['owner', 'admin', 'member']
  ) THEN
    RAISE EXCEPTION 'Workspace access denied.' USING ERRCODE = '42501';
  END IF;

  IF p_operation NOT IN ('analyze', 'apply', 'confirm') OR p_request_id IS NULL
    OR p_request_hash IS NULL OR p_request_hash !~ '^[0-9a-f]{64}$' THEN
    RAISE EXCEPTION 'Invalid AI request key.' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.ai_request_receipts(workspace_id, operation, request_id, request_hash)
  VALUES (p_workspace_id, p_operation, p_request_id, p_request_hash)
  ON CONFLICT (workspace_id, operation, request_id) DO NOTHING
  RETURNING request_id INTO v_claimed;

  IF v_claimed IS NOT NULL THEN
    RETURN NULL;
  END IF;

  SELECT request_hash, response
    INTO v_existing_hash, v_response
    FROM public.ai_request_receipts
    WHERE workspace_id = p_workspace_id
      AND operation = p_operation
      AND request_id = p_request_id;

  IF v_existing_hash <> p_request_hash THEN
    RAISE EXCEPTION 'Request ID was already used with a different payload.' USING ERRCODE = '22023';
  END IF;

  IF v_response IS NULL THEN
    RAISE EXCEPTION 'AI request is already being processed.' USING ERRCODE = '55P03';
  END IF;

  RETURN v_response;
END;
$$;

CREATE OR REPLACE FUNCTION public.persist_ai_analysis(
  p_workspace_id UUID,
  p_request_id UUID,
  p_request_hash TEXT,
  p_transcript TEXT,
  p_local_date DATE,
  p_provider TEXT,
  p_status JSONB,
  p_analysis JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_existing JSONB;
  v_conversation_id UUID;
  v_response JSONB;
BEGIN
  v_existing := public.claim_ai_request(p_workspace_id, 'analyze', p_request_id, p_request_hash);
  IF v_existing IS NOT NULL THEN
    RETURN jsonb_build_object('response', v_existing, 'replayed', true);
  END IF;

  INSERT INTO public.ai_conversations(workspace_id, title)
  VALUES (p_workspace_id, 'Daily Update — ' || p_local_date::TEXT)
  RETURNING id INTO v_conversation_id;

  INSERT INTO public.ai_messages(workspace_id, conversation_id, role, content, metadata)
  VALUES
    (
      p_workspace_id,
      v_conversation_id,
      'user',
      p_transcript,
      jsonb_build_object('log_date', p_local_date, 'kind', 'daily_voice_update')
    ),
    (
      p_workspace_id,
      v_conversation_id,
      'assistant',
      coalesce(p_analysis->>'summary', ''),
      jsonb_build_object(
        'kind', 'daily_analysis',
        'status', 'pending_review',
        'provider', p_provider,
        'model', p_status->>'model',
        'log_date', p_local_date,
        'analysis', p_analysis
      )
    );

  v_response := jsonb_build_object(
    'conversationId', v_conversation_id,
    'localDate', p_local_date,
    'provider', p_provider,
    'status', p_status,
    'analysis', p_analysis,
    'requestId', p_request_id
  );

  UPDATE public.ai_request_receipts
    SET response = v_response,
        conversation_id = v_conversation_id
    WHERE workspace_id = p_workspace_id
      AND operation = 'analyze'
      AND request_id = p_request_id;

  RETURN jsonb_build_object('response', v_response, 'replayed', false);
END;
$$;

CREATE OR REPLACE FUNCTION public.apply_ai_daily_analysis(
  p_workspace_id UUID,
  p_request_id UUID,
  p_request_hash TEXT,
  p_payload JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_existing JSONB;
  v_response JSONB;
  v_item JSONB;
  v_subitem JSONB;
  v_order BIGINT;
  v_wellness JSONB;
  v_conversation_id UUID;
  v_goal_id UUID;
  v_now TIMESTAMPTZ := clock_timestamp();
  v_rows INTEGER;
  v_open_titles TEXT[] := ARRAY[]::TEXT[];
  v_title TEXT;
  v_what_went_well TEXT;
  v_what_was_difficult TEXT;
  v_tomorrow_priority TEXT;
  v_note_parts TEXT[] := ARRAY[]::TEXT[];
  v_reflection TEXT;
  v_stats JSONB := jsonb_build_object(
    'completed_tasks', 0,
    'new_tasks', 0,
    'updated_tasks', 0,
    'goals_updated', 0,
    'goals_created', 0,
    'milestones_updated', 0,
    'habits_logged', 0,
    'activities_logged', 0,
    'wellness_saved', false
  );
BEGIN
  v_existing := public.claim_ai_request(p_workspace_id, 'apply', p_request_id, p_request_hash);
  IF v_existing IS NOT NULL THEN
    RETURN jsonb_build_object('response', v_existing, 'replayed', true);
  END IF;

  IF p_payload->>'conversation_id' IS NOT NULL THEN
    v_conversation_id := (p_payload->>'conversation_id')::UUID;
    PERFORM 1 FROM public.ai_conversations
      WHERE id = v_conversation_id AND workspace_id = p_workspace_id;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Conversation is unavailable in this workspace.' USING ERRCODE = '22023';
    END IF;
  END IF;

  FOR v_item IN SELECT value FROM jsonb_array_elements(coalesce(p_payload->'completed_tasks', '[]'::JSONB)) AS e(value)
  LOOP
    IF v_item->>'matched_task_id' IS NOT NULL THEN
      UPDATE public.tasks
        SET status = 'completed', completed_at = v_now
        WHERE id = (v_item->>'matched_task_id')::UUID AND workspace_id = p_workspace_id;
      GET DIAGNOSTICS v_rows = ROW_COUNT;
      IF v_rows = 0 THEN RAISE EXCEPTION 'A matched task is unavailable.' USING ERRCODE = '22023'; END IF;
    ELSE
      INSERT INTO public.tasks(workspace_id, goal_id, title, status, completed_at, notes)
      VALUES (
        p_workspace_id,
        nullif(v_item->>'goal_id', '')::UUID,
        v_item->>'title',
        'completed',
        v_now,
        coalesce(v_item->>'note', 'Completed via AI daily update.')
      );
    END IF;
    v_stats := jsonb_set(v_stats, '{completed_tasks}', to_jsonb((v_stats->>'completed_tasks')::INTEGER + 1));
  END LOOP;

  SELECT coalesce(array_agg(lower(btrim(title))), ARRAY[]::TEXT[])
    INTO v_open_titles
    FROM public.tasks
    WHERE workspace_id = p_workspace_id
      AND archived_at IS NULL
      AND status <> 'completed';

  FOR v_item IN SELECT value FROM jsonb_array_elements(coalesce(p_payload->'new_tasks', '[]'::JSONB)) AS e(value)
  LOOP
    v_title := btrim(v_item->>'title');
    IF lower(v_title) = ANY(v_open_titles) THEN CONTINUE; END IF;
    INSERT INTO public.tasks(workspace_id, goal_id, title, priority, status, description, due_at)
    VALUES (
      p_workspace_id,
      nullif(v_item->>'goal_id', '')::UUID,
      v_title,
      coalesce(v_item->>'priority', 'medium'),
      'todo',
      v_item->>'description',
      CASE WHEN v_item->>'due_date' IS NULL THEN NULL
        ELSE ((v_item->>'due_date') || ' 12:00:00+00')::TIMESTAMPTZ END
    );
    v_open_titles := array_append(v_open_titles, lower(v_title));
    v_stats := jsonb_set(v_stats, '{new_tasks}', to_jsonb((v_stats->>'new_tasks')::INTEGER + 1));
  END LOOP;

  FOR v_item IN SELECT value FROM jsonb_array_elements(coalesce(p_payload->'updated_tasks', '[]'::JSONB)) AS e(value)
  LOOP
    IF v_item->>'matched_task_id' IS NOT NULL THEN
      UPDATE public.tasks
        SET status = coalesce(v_item->>'status', 'todo'),
            due_at = CASE WHEN v_item->>'new_due_date' IS NULL THEN NULL
              ELSE ((v_item->>'new_due_date') || ' 12:00:00+00')::TIMESTAMPTZ END,
            notes = v_item->>'reason'
        WHERE id = (v_item->>'matched_task_id')::UUID AND workspace_id = p_workspace_id;
      GET DIAGNOSTICS v_rows = ROW_COUNT;
      IF v_rows = 0 THEN RAISE EXCEPTION 'A matched task is unavailable.' USING ERRCODE = '22023'; END IF;
    ELSE
      INSERT INTO public.tasks(workspace_id, title, status, due_at, notes)
      VALUES (
        p_workspace_id,
        v_item->>'title',
        'todo',
        CASE WHEN v_item->>'new_due_date' IS NULL THEN NULL
          ELSE ((v_item->>'new_due_date') || ' 12:00:00+00')::TIMESTAMPTZ END,
        coalesce(v_item->>'reason', 'Unfinished item carried forward.')
      );
    END IF;
    v_stats := jsonb_set(v_stats, '{updated_tasks}', to_jsonb((v_stats->>'updated_tasks')::INTEGER + 1));
  END LOOP;

  FOR v_item IN SELECT value FROM jsonb_array_elements(coalesce(p_payload->'goal_progress', '[]'::JSONB)) AS e(value)
  LOOP
    IF v_item->>'action' = 'update_existing' AND v_item->>'matched_goal_id' IS NOT NULL THEN
      UPDATE public.goals
        SET manual_progress = CASE WHEN v_item ? 'suggested_progress_percent'
          AND v_item->'suggested_progress_percent' <> 'null'::JSONB
          THEN least(100, greatest(0, (v_item->>'suggested_progress_percent')::NUMERIC))
          ELSE manual_progress END,
            notes = CASE WHEN nullif(v_item->>'progress_delta_note', '') IS NOT NULL
              THEN v_item->>'progress_delta_note' ELSE notes END
        WHERE id = (v_item->>'matched_goal_id')::UUID AND workspace_id = p_workspace_id;
      GET DIAGNOSTICS v_rows = ROW_COUNT;
      IF v_rows = 0 THEN RAISE EXCEPTION 'A matched goal is unavailable.' USING ERRCODE = '22023'; END IF;
      IF (v_item ? 'suggested_progress_percent' AND v_item->'suggested_progress_percent' <> 'null'::JSONB)
        OR nullif(v_item->>'progress_delta_note', '') IS NOT NULL THEN
        v_stats := jsonb_set(v_stats, '{goals_updated}', to_jsonb((v_stats->>'goals_updated')::INTEGER + 1));
      END IF;
    ELSE
      INSERT INTO public.goals(workspace_id, title, description, progress_type, status)
      VALUES (p_workspace_id, v_item->>'title', v_item->>'progress_delta_note', 'milestones', 'active')
      RETURNING id INTO v_goal_id;
      v_stats := jsonb_set(v_stats, '{goals_created}', to_jsonb((v_stats->>'goals_created')::INTEGER + 1));
      FOR v_subitem, v_order IN
        SELECT value, sort_order
          FROM jsonb_array_elements(coalesce(v_item->'suggested_milestones', '[]'::JSONB))
            WITH ORDINALITY AS suggested(value, sort_order)
      LOOP
        INSERT INTO public.milestones(workspace_id, goal_id, title, status, sort_order)
        VALUES (
          p_workspace_id,
          v_goal_id,
          v_subitem#>>'{}',
          'pending',
          v_order
        );
      END LOOP;
    END IF;
  END LOOP;

  FOR v_item IN SELECT value FROM jsonb_array_elements(coalesce(p_payload->'milestones', '[]'::JSONB)) AS e(value)
  LOOP
    IF v_item->>'matched_milestone_id' IS NOT NULL THEN
      UPDATE public.milestones
        SET status = coalesce(v_item->>'status', 'completed'),
            completed_at = CASE WHEN v_item->>'status' = 'completed' THEN v_now ELSE NULL END
        WHERE id = (v_item->>'matched_milestone_id')::UUID AND workspace_id = p_workspace_id;
      GET DIAGNOSTICS v_rows = ROW_COUNT;
      IF v_rows = 0 THEN RAISE EXCEPTION 'A matched milestone is unavailable.' USING ERRCODE = '22023'; END IF;
      v_stats := jsonb_set(v_stats, '{milestones_updated}', to_jsonb((v_stats->>'milestones_updated')::INTEGER + 1));
    ELSIF v_item->>'goal_id' IS NOT NULL THEN
      INSERT INTO public.milestones(workspace_id, goal_id, title, status, due_date, completed_at)
      VALUES (
        p_workspace_id,
        (v_item->>'goal_id')::UUID,
        v_item->>'title',
        coalesce(v_item->>'status', 'completed'),
        nullif(v_item->>'due_date', '')::DATE,
        CASE WHEN v_item->>'status' = 'completed' THEN v_now ELSE NULL END
      );
      v_stats := jsonb_set(v_stats, '{milestones_updated}', to_jsonb((v_stats->>'milestones_updated')::INTEGER + 1));
    END IF;
  END LOOP;

  FOR v_item IN SELECT value FROM jsonb_array_elements(coalesce(p_payload->'habits', '[]'::JSONB)) AS e(value)
  LOOP
    IF v_item->>'matched_habit_id' IS NULL THEN CONTINUE; END IF;
    INSERT INTO public.habit_logs(workspace_id, habit_id, log_date, completed, notes)
    VALUES (
      p_workspace_id,
      (v_item->>'matched_habit_id')::UUID,
      (v_item->>'log_date')::DATE,
      (v_item->>'completed')::BOOLEAN,
      v_item->>'note'
    )
    ON CONFLICT (habit_id, log_date) DO UPDATE
      SET completed = EXCLUDED.completed, notes = EXCLUDED.notes;
    v_stats := jsonb_set(v_stats, '{habits_logged}', to_jsonb((v_stats->>'habits_logged')::INTEGER + 1));
  END LOOP;

  FOR v_item IN SELECT value FROM jsonb_array_elements(coalesce(p_payload->'activities', '[]'::JSONB)) AS e(value)
  LOOP
    INSERT INTO public.activity_entries(
      workspace_id, goal_id, title, activity_type, status, activity_date,
      duration_minutes, description, occurred_at, source
    )
    VALUES (
      p_workspace_id,
      nullif(v_item->>'goal_id', '')::UUID,
      v_item->>'title',
      coalesce(v_item->>'activity_type', 'other'),
      coalesce(v_item->>'status', 'completed'),
      (v_item->>'activity_date')::DATE,
      nullif(v_item->>'duration_minutes', '')::INTEGER,
      v_item->>'description',
      v_now,
      'ai_chat'
    );
    v_stats := jsonb_set(v_stats, '{activities_logged}', to_jsonb((v_stats->>'activities_logged')::INTEGER + 1));
  END LOOP;

  v_what_went_well := nullif((
    SELECT string_agg(value, ' • ') FROM jsonb_array_elements_text(coalesce(p_payload->'achievements', '[]'::JSONB))
  ), '');
  v_what_was_difficult := nullif((
    SELECT string_agg(value, ' • ' ORDER BY group_order, item_order)
    FROM (
      SELECT value, 1 AS group_order, ordinality AS item_order
        FROM jsonb_array_elements_text(coalesce(p_payload->'challenges', '[]'::JSONB))
          WITH ORDINALITY AS challenge(value, ordinality)
      UNION ALL
      SELECT value, 2 AS group_order, ordinality AS item_order
        FROM jsonb_array_elements_text(coalesce(p_payload->'unfinished_work', '[]'::JSONB))
          WITH ORDINALITY AS unfinished(value, ordinality)
    ) AS difficult(value, group_order, item_order)
  ), '');
  SELECT value->>'title' INTO v_tomorrow_priority
    FROM jsonb_array_elements(coalesce(p_payload->'tomorrows_plan', '[]'::JSONB)) WITH ORDINALITY AS plan(value, ordinality)
    ORDER BY ordinality LIMIT 1;
  IF v_tomorrow_priority IS NULL THEN
    SELECT value INTO v_tomorrow_priority
      FROM jsonb_array_elements_text(coalesce(p_payload->'recommendations', '[]'::JSONB)) WITH ORDINALITY AS rec(value, ordinality)
      ORDER BY ordinality LIMIT 1;
  END IF;

  v_wellness := p_payload->'wellness';
  IF v_wellness IS NOT NULL AND v_wellness <> 'null'::JSONB THEN
    IF v_wellness->>'sleep_hours' IS NOT NULL THEN v_note_parts := array_append(v_note_parts, 'Sleep: ' || (v_wellness->>'sleep_hours') || 'h'); END IF;
    IF nullif(v_wellness->>'sleep_quality', '') IS NOT NULL THEN v_note_parts := array_append(v_note_parts, 'Quality: ' || (v_wellness->>'sleep_quality')); END IF;
    IF nullif(v_wellness->>'exercise_note', '') IS NOT NULL THEN v_note_parts := array_append(v_note_parts, 'Exercise: ' || (v_wellness->>'exercise_note')); END IF;
    IF nullif(v_wellness->>'physical_condition', '') IS NOT NULL THEN v_note_parts := array_append(v_note_parts, 'Condition: ' || (v_wellness->>'physical_condition')); END IF;
  END IF;
  v_reflection := nullif(array_to_string(v_note_parts, ' · '), '');

  IF coalesce((p_payload->>'save_daily_summary')::BOOLEAN, true)
    AND (v_what_went_well IS NOT NULL OR v_what_was_difficult IS NOT NULL OR v_tomorrow_priority IS NOT NULL
      OR nullif(v_wellness->>'energy_score', '') IS NOT NULL
      OR nullif(v_wellness->>'mood_score', '') IS NOT NULL
      OR v_reflection IS NOT NULL) THEN
    INSERT INTO public.daily_logs(
      workspace_id, log_date, what_went_well, what_was_difficult, tomorrow_priority,
      energy_score, mood_score, reflection
    )
    VALUES (
      p_workspace_id,
      (p_payload->>'log_date')::DATE,
      v_what_went_well,
      v_what_was_difficult,
      v_tomorrow_priority,
      nullif(v_wellness->>'energy_score', '')::SMALLINT,
      nullif(v_wellness->>'mood_score', '')::SMALLINT,
      v_reflection
    )
    ON CONFLICT (workspace_id, log_date) DO UPDATE SET
      what_went_well = coalesce(EXCLUDED.what_went_well, public.daily_logs.what_went_well),
      what_was_difficult = coalesce(EXCLUDED.what_was_difficult, public.daily_logs.what_was_difficult),
      tomorrow_priority = coalesce(EXCLUDED.tomorrow_priority, public.daily_logs.tomorrow_priority),
      energy_score = coalesce(EXCLUDED.energy_score, public.daily_logs.energy_score),
      mood_score = coalesce(EXCLUDED.mood_score, public.daily_logs.mood_score),
      reflection = coalesce(EXCLUDED.reflection, public.daily_logs.reflection);

    IF v_wellness IS NOT NULL AND v_wellness <> 'null'::JSONB
      AND (nullif(v_wellness->>'energy_score', '') IS NOT NULL
        OR nullif(v_wellness->>'mood_score', '') IS NOT NULL
        OR v_reflection IS NOT NULL) THEN
      INSERT INTO public.mood_logs(workspace_id, mood_score, energy_score, note, recorded_at)
      VALUES (
        p_workspace_id,
        nullif(v_wellness->>'mood_score', '')::SMALLINT,
        nullif(v_wellness->>'energy_score', '')::SMALLINT,
        v_reflection,
        v_now
      );
      v_stats := jsonb_set(v_stats, '{wellness_saved}', 'true'::JSONB);
    END IF;
  END IF;

  IF v_conversation_id IS NOT NULL THEN
    INSERT INTO public.ai_messages(workspace_id, conversation_id, role, content, metadata)
    VALUES (
      p_workspace_id,
      v_conversation_id,
      'system',
      'Applied confirmed updates for ' || (p_payload->>'log_date') || '.',
      jsonb_build_object(
        'kind', 'daily_apply_result',
        'status', 'confirmed',
        'applied', v_stats,
        'rejected_count', coalesce((p_payload->>'rejected_count')::INTEGER, 0),
        'error_count', 0
      )
    );
  END IF;

  v_response := jsonb_build_object(
    'success', true,
    'stats', v_stats,
    'errors', jsonb_build_array(),
    'requestId', p_request_id
  );
  UPDATE public.ai_request_receipts
    SET response = v_response,
        conversation_id = v_conversation_id
    WHERE workspace_id = p_workspace_id AND operation = 'apply' AND request_id = p_request_id;

  RETURN jsonb_build_object('response', v_response, 'replayed', false);
END;
$$;

CREATE OR REPLACE FUNCTION public.confirm_ai_drafts(
  p_workspace_id UUID,
  p_request_id UUID,
  p_request_hash TEXT,
  p_goal_id UUID,
  p_drafts JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_existing JSONB;
  v_response JSONB;
  v_draft JSONB;
  v_now TIMESTAMPTZ := clock_timestamp();
  v_activities INTEGER := 0;
  v_tasks INTEGER := 0;
  v_milestones INTEGER := 0;
BEGIN
  v_existing := public.claim_ai_request(p_workspace_id, 'confirm', p_request_id, p_request_hash);
  IF v_existing IS NOT NULL THEN
    RETURN jsonb_build_object('response', v_existing, 'replayed', true);
  END IF;

  IF p_goal_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.goals WHERE id = p_goal_id AND workspace_id = p_workspace_id
  ) THEN
    RAISE EXCEPTION 'Goal is unavailable in this workspace.' USING ERRCODE = '22023';
  END IF;

  FOR v_draft IN SELECT value FROM jsonb_array_elements(coalesce(p_drafts, '[]'::JSONB)) AS e(value)
  LOOP
    CASE v_draft->>'kind'
      WHEN 'activity' THEN
        INSERT INTO public.activity_entries(
          workspace_id, goal_id, title, description, activity_type, status,
          activity_date, duration_minutes, occurred_at, source, source_metadata
        )
        VALUES (
          p_workspace_id, p_goal_id, v_draft->>'title', v_draft->>'description',
          v_draft->>'activity_type', v_draft->>'status', (v_draft->>'activity_date')::DATE,
          nullif(v_draft->>'duration_minutes', '')::INTEGER, v_now, 'ai_chat',
          CASE WHEN nullif(v_draft->>'confidence_note', '') IS NULL THEN NULL
            ELSE jsonb_build_object('confidence_note', v_draft->>'confidence_note') END
        );
        v_activities := v_activities + 1;
      WHEN 'task' THEN
        INSERT INTO public.tasks(workspace_id, goal_id, title, description, priority, status, due_at)
        VALUES (
          p_workspace_id, p_goal_id, v_draft->>'title', v_draft->>'description',
          v_draft->>'priority', 'todo',
          CASE WHEN v_draft->>'due_date' IS NULL THEN NULL
            ELSE ((v_draft->>'due_date') || ' 12:00:00+00')::TIMESTAMPTZ END
        );
        v_tasks := v_tasks + 1;
      WHEN 'milestone' THEN
        IF p_goal_id IS NULL THEN
          RAISE EXCEPTION 'Select a goal before saving milestone drafts.' USING ERRCODE = '22023';
        END IF;
        INSERT INTO public.milestones(workspace_id, goal_id, title, description, due_date, status)
        VALUES (
          p_workspace_id, p_goal_id, v_draft->>'title', v_draft->>'description',
          nullif(v_draft->>'suggested_due_date', '')::DATE, 'pending'
        );
        v_milestones := v_milestones + 1;
      ELSE
        RAISE EXCEPTION 'Unknown AI draft kind.' USING ERRCODE = '22023';
    END CASE;
  END LOOP;

  v_response := jsonb_build_object(
    'success', true,
    'saved', jsonb_build_object(
      'activities', v_activities,
      'tasks', v_tasks,
      'milestones', v_milestones
    ),
    'requestId', p_request_id
  );
  INSERT INTO public.ai_request_receipts(workspace_id, operation, request_id, request_hash, response)
  VALUES (p_workspace_id, 'confirm', p_request_id, p_request_hash, v_response)
  ON CONFLICT (workspace_id, operation, request_id) DO UPDATE SET response = EXCLUDED.response;

  RETURN jsonb_build_object('response', v_response, 'replayed', false);
END;
$$;

REVOKE ALL ON FUNCTION public.claim_ai_request(UUID, TEXT, UUID, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.persist_ai_analysis(UUID, UUID, TEXT, TEXT, DATE, TEXT, JSONB, JSONB) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.apply_ai_daily_analysis(UUID, UUID, TEXT, JSONB) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.confirm_ai_drafts(UUID, UUID, TEXT, UUID, JSONB) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.persist_ai_analysis(UUID, UUID, TEXT, TEXT, DATE, TEXT, JSONB, JSONB) TO authenticated;
GRANT EXECUTE ON FUNCTION public.apply_ai_daily_analysis(UUID, UUID, TEXT, JSONB) TO authenticated;
GRANT EXECUTE ON FUNCTION public.confirm_ai_drafts(UUID, UUID, TEXT, UUID, JSONB) TO authenticated;
