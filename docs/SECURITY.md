# LifeOS 2027 — Security & Multi-Tenancy

## Security Model

1. **Authentication**: Supabase Auth session verified server-side via `@supabase/ssr`.
2. **Active Workspace Resolution**: Server code resolves `workspace_id` from `workspace_members` for `auth.uid()`. Query parameters or client-sent `workspace_id` values are never trusted.
3. **Database Row Level Security (RLS)**: Enabled on all 25 tables. Explicit `SELECT`, `INSERT`, `UPDATE`, and `DELETE` policies verify active membership using `is_workspace_member()` / `has_workspace_role()`.
4. **Composite Foreign Keys**: Prevent cross-tenant parent/child links directly at the database layer.
5. **No Service-Role Exposure**: `SUPABASE_SERVICE_ROLE_KEY` is never prefixed with `NEXT_PUBLIC_` and is unused in normal user flows.
6. **AI Privacy**: `GROQ_API_KEY` is server-only. Journal entries, mood notes, and financial records are excluded from AI context by default. AI outputs are untrusted drafts validated with Zod and never execute SQL.
7. **HTTP Security Headers**: `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, and restrictive `Permissions-Policy`.
8. **Distributed Rate Limiting**: Migration `20261229000003_rate_limiting.sql` implements an atomic, PostgreSQL-backed fixed-window rate limiter (`public.check_rate_limit(p_scope)`) that works safely across multiple serverless/edge instances without Redis or unreliable per-process memory maps. Direct table privileges on `rate_limit_buckets` are revoked from `PUBLIC`, `anon`, and `authenticated` and denied by RLS. Scope limits are hardcoded inside PostgreSQL (`ai_extract`: 15/60s, `ai_confirm`: 20/60s, `workspace_export`: 5/300s) so clients cannot bypass or reset their own window via RPC parameters, and expired buckets are opportunistically pruned. Database errors fail closed (`503`) in production. Login/signup rate limiting is enforced natively by Supabase Auth (GoTrue) plus recommended edge/WAF rules at your host (e.g., Cloudflare Rate Limiting).
9. **Secret-Redacting Structured Logging**: `src/lib/security/logger.ts` strips sensitive keys (`password`, `token`, `authorization`, `api_key`, `cookie`, `secret`, etc.) from server log entries.

## Workspace Provisioning

On user signup, the `on_auth_user_created` trigger invokes `public.provision_user_workspace()` (`SECURITY DEFINER`, fixed `search_path = public, pg_temp`), which idempotently creates:
1. A row in `profiles`
2. One private `personal` workspace
3. An `owner` row in `workspace_members`
4. The 8 default `life_categories`

Direct client inserts into `workspace_members` are blocked by RLS (`WITH CHECK (false)`).

## Account Deletion

Because Supabase Auth restricts `auth.users` deletion to service-role / admin contexts:
1. Users export their workspace JSON from **Settings → Data Ownership & Export**.
2. To delete the account, remove the user from **Supabase Dashboard → Authentication → Users** (or build a dedicated trusted admin route protected by `SUPABASE_SERVICE_ROLE_KEY`).
3. Ensure dependent tenant rows are deleted/archived according to your retention preference (`ON DELETE RESTRICT` protects life history from accidental cascades).
