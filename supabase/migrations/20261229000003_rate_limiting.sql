-- =============================================================================
-- LifeOS 2027 — Migration 003: Distributed PostgreSQL Rate Limiting
-- =============================================================================
-- Works safely across multiple serverless / edge / Node instances without Redis.
-- No direct client access is allowed (RLS enabled with zero permissive policies).
-- Only the SECURITY DEFINER RPC `check_rate_limit` can read/write buckets.
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.rate_limit_buckets (
  bucket_key TEXT PRIMARY KEY CHECK (char_length(bucket_key) BETWEEN 1 AND 240),
  window_start TIMESTAMPTZ NOT NULL DEFAULT now(),
  request_count INTEGER NOT NULL DEFAULT 1 CHECK (request_count >= 0),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.rate_limit_buckets ENABLE ROW LEVEL SECURITY;

-- Explicitly deny direct table access from anon/authenticated roles
DROP POLICY IF EXISTS rate_limit_buckets_deny_all ON public.rate_limit_buckets;
CREATE POLICY rate_limit_buckets_deny_all ON public.rate_limit_buckets
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

-- Atomic fixed-window rate limiter scoped strictly to auth.uid() when called
-- by authenticated users so one user cannot exhaust another user's bucket.
CREATE OR REPLACE FUNCTION public.check_rate_limit(
  p_scope TEXT,
  p_max_requests INTEGER,
  p_window_seconds INTEGER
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

  IF p_max_requests < 1 OR p_window_seconds < 1 THEN
    RAISE EXCEPTION 'Invalid rate limit parameters';
  END IF;

  v_key := p_scope || ':' || v_uid::text;
  v_window := make_interval(secs => p_window_seconds);

  INSERT INTO public.rate_limit_buckets AS b (bucket_key, window_start, request_count, updated_at)
  VALUES (v_key, v_now, 1, v_now)
  ON CONFLICT (bucket_key) DO UPDATE
  SET
    request_count = CASE
      WHEN b.window_start + v_window <= v_now THEN 1
      ELSE b.request_count + 1
    END,
    window_start = CASE
      WHEN b.window_start + v_window <= v_now THEN v_now
      ELSE b.window_start
    END,
    updated_at = v_now
  RETURNING b.request_count, b.window_start INTO v_count, v_start;

  RETURN QUERY
  SELECT
    (v_count <= p_max_requests) AS allowed,
    GREATEST(0, p_max_requests - v_count) AS remaining,
    (v_start + v_window) AS reset_at;
END;
$$;

REVOKE ALL ON FUNCTION public.check_rate_limit(TEXT, INTEGER, INTEGER) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.check_rate_limit(TEXT, INTEGER, INTEGER) FROM anon;
GRANT EXECUTE ON FUNCTION public.check_rate_limit(TEXT, INTEGER, INTEGER) TO authenticated;
