-- =============================================================================
-- LifeOS 2027 — Migration 003: Hardened Distributed PostgreSQL Rate Limiting
-- =============================================================================
-- Works safely across multiple serverless / edge / Node instances without Redis.
-- Security guarantees:
-- 1. RLS enabled + direct table privileges revoked from PUBLIC, anon, authenticated.
-- 2. Limits (max requests & window) are hardcoded in PostgreSQL per allowlisted
--    scope so clients CANNOT bypass or reset their own window via RPC args.
-- 3. Bucket keys are scoped strictly to auth.uid() (unauthenticated calls fail).
-- 4. Atomic INSERT ... ON CONFLICT DO UPDATE prevents concurrency race conditions.
-- 5. Expired buckets are indexed and pruned automatically to avoid unbounded growth.
-- 6. Fixed search_path = public, pg_temp prevents search_path hijacking.
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.rate_limit_buckets (
  bucket_key TEXT PRIMARY KEY CHECK (char_length(bucket_key) BETWEEN 1 AND 240),
  window_start TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (now() + INTERVAL '5 minutes'),
  request_count INTEGER NOT NULL DEFAULT 1 CHECK (request_count >= 0),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_rate_limit_buckets_expires_at
  ON public.rate_limit_buckets(expires_at);

ALTER TABLE public.rate_limit_buckets ENABLE ROW LEVEL SECURITY;

-- Defense in depth: revoke all direct table privileges from API roles
REVOKE ALL ON TABLE public.rate_limit_buckets FROM PUBLIC, anon, authenticated;

-- Explicitly deny direct table access from anon/authenticated roles
DROP POLICY IF EXISTS rate_limit_buckets_deny_all ON public.rate_limit_buckets;
CREATE POLICY rate_limit_buckets_deny_all ON public.rate_limit_buckets
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

-- Remove legacy 3-argument signature if it was ever created
DROP FUNCTION IF EXISTS public.check_rate_limit(TEXT, INTEGER, INTEGER);

-- Hardened single-argument RPC: limits are enforced exclusively by PostgreSQL.
CREATE OR REPLACE FUNCTION public.check_rate_limit(
  p_scope TEXT
)
RETURNS TABLE (
  allowed BOOLEAN,
  remaining INTEGER,
  reset_at TIMESTAMPTZ
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid UUID;
  v_max_requests INTEGER;
  v_window_seconds INTEGER;
  v_key TEXT;
  v_now TIMESTAMPTZ := now();
  v_window INTERVAL;
  v_count INTEGER;
  v_start TIMESTAMPTZ;
BEGIN
  v_uid := auth.uid();
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  -- Strict server-side allowlist: clients cannot supply arbitrary scopes,
  -- inflate max_requests, or shorten window_seconds to reset their bucket.
  CASE p_scope
    WHEN 'ai_extract' THEN
      v_max_requests := 15;
      v_window_seconds := 60;
    WHEN 'ai_confirm' THEN
      v_max_requests := 20;
      v_window_seconds := 60;
    WHEN 'workspace_export' THEN
      v_max_requests := 5;
      v_window_seconds := 300;
    ELSE
      RAISE EXCEPTION 'Invalid rate limit scope: %', COALESCE(p_scope, 'NULL');
  END CASE;

  v_key := p_scope || ':' || v_uid::text;
  v_window := make_interval(secs => v_window_seconds);

  -- Opportunistic bounded cleanup of expired buckets to prevent unbounded growth
  DELETE FROM public.rate_limit_buckets
  WHERE bucket_key IN (
    SELECT bucket_key
    FROM public.rate_limit_buckets
    WHERE expires_at < (v_now - INTERVAL '1 hour')
    LIMIT 25
  );

  INSERT INTO public.rate_limit_buckets AS b (
    bucket_key,
    window_start,
    expires_at,
    request_count,
    updated_at
  )
  VALUES (v_key, v_now, v_now + v_window, 1, v_now)
  ON CONFLICT (bucket_key) DO UPDATE
  SET
    request_count = CASE
      WHEN b.expires_at <= v_now THEN 1
      ELSE b.request_count + 1
    END,
    window_start = CASE
      WHEN b.expires_at <= v_now THEN v_now
      ELSE b.window_start
    END,
    expires_at = CASE
      WHEN b.expires_at <= v_now THEN v_now + v_window
      ELSE b.expires_at
    END,
    updated_at = v_now
  RETURNING b.request_count, b.window_start INTO v_count, v_start;

  RETURN QUERY
  SELECT
    (v_count <= v_max_requests) AS allowed,
    GREATEST(0, v_max_requests - v_count) AS remaining,
    (v_start + v_window) AS reset_at;
END;
$$;

REVOKE ALL ON FUNCTION public.check_rate_limit(TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.check_rate_limit(TEXT) FROM anon;
GRANT EXECUTE ON FUNCTION public.check_rate_limit(TEXT) TO authenticated;
