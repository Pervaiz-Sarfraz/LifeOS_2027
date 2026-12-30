# LifeOS 2027 — Deployment Guide

## Hosting Considerations

- **Cloudflare Workers (recommended free-tier candidate for public deployments)**: Evaluate the OpenNext Cloudflare adapter (`@opennextjs/cloudflare`) and current Workers limits at https://developers.cloudflare.com/workers/platform/limits/.
- **Vercel Hobby**: Suitable only for personal, non-commercial use under Vercel's terms (https://vercel.com/docs/plans/hobby). Do not assume Hobby permits commercial SaaS usage.

## Pre-Deployment Checklist

1. Apply all SQL migrations in `supabase/migrations/` (including `20261229000003_rate_limiting.sql` for distributed API rate limiting) to your production Supabase project.
2. Add your deployed URL + `/auth/callback` to Supabase **Authentication → URL Configuration**.
3. Set environment variables in your hosting platform dashboard:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `NEXT_PUBLIC_APP_URL`
   - `AI_PROVIDER` (`manual` or `groq`)
   - `GROQ_API_KEY` (server-only secret, optional)
   - `GROQ_MODEL` (`openai/gpt-oss-20b`)
   - *(Optional Google Calendar OAuth)*:
     - `GOOGLE_CLIENT_ID`
     - `GOOGLE_CLIENT_SECRET`
     - `GOOGLE_REDIRECT_URI` — Local: `http://localhost:3000/api/calendar/google/callback` · Production: `https://<your-domain>/api/calendar/google/callback`
     - `TOKEN_ENCRYPTION_KEY` (server-only 64-hex-char AES-256-GCM key for encrypting OAuth tokens at rest)
4. Run locally before deploying:
   ```powershell
   npm run typecheck
   npm run lint
   npm test
   npm run build
   ```
5. Remember that Supabase Free projects may pause after inactivity and do not include automatic backups—schedule periodic JSON exports from Settings or `pg_dump` backups.
