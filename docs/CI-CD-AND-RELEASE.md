# LifeOS 2027 — CI/CD & Release Guide

LifeOS 2027 intentionally operates with **exactly two environments**:

1. **Local Development** (`D:\Planner`, `.env.local`, `http://localhost:3000`)
2. **Production** (`main` branch → Vercel → `https://lifeos2027-eight.vercel.app`)

There is no separate staging environment, no second Supabase project, and no duplicate GitHub deployment workflow. **GitHub Actions runs CI only. Vercel handles CD automatically.**

---

## 1. Branching Strategy

| Branch | Purpose | Lifetime |
|---|---|---|
| `main` | Production (protected; deploys automatically via Vercel) | Permanent |
| `feature/<description>` | New features | Temporary (delete after merge) |
| `fix/<description>` | Bug fixes | Temporary (delete after merge) |
| `chore/<description>` | Maintenance, CI, docs, deps | Temporary (delete after merge) |
| `refactor/<description>` | Internal code improvements | Temporary (delete after merge) |

### Standard Workflow

```powershell
# 1. Start from an up-to-date main branch
git checkout main
git pull origin main

# 2. Create a temporary branch
git checkout -b feature/your-description

# 3. Develop locally, then commit safe files only (never .env.local)
git status
git add <files>
git commit -m "Describe your change"

# 4. Push branch → triggers GitHub Actions CI + Vercel Preview deployment
git push -u origin feature/your-description

# 5. Open a Pull Request targeting main on GitHub
# 6. Wait for both required CI checks to pass
# 7. Merge PR into main → Vercel automatically deploys Production
```

---

## 2. GitHub Actions CI Pipeline (`.github/workflows/ci.yml`)

Triggers on:
- Pull requests targeting `main`
- Pushes to `main`, `feature/**`, `fix/**`, `chore/**`, and `refactor/**`

Runtime: **Node.js 24** with `npm ci` and dependency caching.

### Required Status Checks
1. **`Validate (Typecheck, Lint, Unit & Build)`**
   - `npm run typecheck`
   - `npm run lint`
   - `npm test` (unit tests + live RLS isolation test when test secrets exist)
   - `npm run build`
2. **`Playwright E2E`** *(runs after `validate` passes)*
   - Cached Chromium browser installation
   - `npm run test:e2e`
   - Uploads `playwright-report/` and `test-results/` artifacts for 7 days

---

## 3. GitHub Secrets Required (CI Only)

Add under **GitHub Repository → Settings → Secrets and variables → Actions**:

| Secret | Purpose |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL (`shwzzyyxsukjrhqdpqsr`) |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase anon/publishable key |
| `TEST_USER_A_EMAIL` | Dedicated E2E test account A (owner of isolated test workspace) |
| `TEST_USER_A_PASSWORD` | Password for dedicated test account A |
| `TEST_USER_B_EMAIL` | Dedicated E2E test account B (for RLS cross-tenant verification) |
| `TEST_USER_B_PASSWORD` | Password for dedicated test account B |

**Never** store `SUPABASE_SERVICE_ROLE_KEY`, `GROQ_API_KEY`, `GOOGLE_CLIENT_SECRET`, or `TOKEN_ENCRYPTION_KEY` in GitHub Actions CI — CI runs with `AI_PROVIDER=manual` and does not need production AI/OAuth secrets.

---

## 4. E2E Testing Safety (Single Supabase Project)

Because LifeOS intentionally uses one Supabase project (`shwzzyyxsukjrhqdpqsr`):
- CI uses **dedicated test accounts** (`TEST_USER_A` and `TEST_USER_B`), never real user accounts.
- Every tenant-owned record created by E2E/RLS tests is scoped to those test workspaces and cleaned up in `finally` blocks or archived by unique `E2E ... <timestamp>` titles.
- PostgreSQL RLS + composite foreign keys guarantee test accounts can **never** read, modify, or delete real user records.
- On untrusted fork PRs where GitHub hides secrets, authenticated suites skip safely while public/auth-guard/401 tests still run.
- **Limitation**: Heavy concurrent CI runs against the same test user could contend on `focus_sessions` or rate limits; concurrency cancellation and `workers: 1` mitigate this.

---

## 5. Branch Protection Setup for `main`

In **GitHub → Settings → Branches → Add branch protection rule** (or **Rulesets**):

- Branch name pattern: `main`
- Enable **Require a pull request before merging** (require 1 approval if collaborating)
- Enable **Require status checks to pass before merging**:
  - `Validate (Typecheck, Lint, Unit & Build)`
  - `Playwright E2E`
- Enable **Require branches to be up to date before merging**
- Enable **Do not allow bypassing the above settings** (recommended)
- Leave **Allow force pushes** **OFF**
- Leave **Allow deletions** **OFF**

---

## 6. Vercel Automatic Deployment

- Connected repository: `Pervaiz-Sarfraz/LifeOS_2027`
- Production branch: `main`
- Production URL: `https://lifeos2027-eight.vercel.app`
- Behavior:
  - Push to feature branch / open PR → **Vercel Preview Deployment**
  - Merge PR into `main` → **Vercel Production Deployment**

---

## 7. Environment Variable Checklist (from `src/lib/env.ts`)

| Variable | Local (`.env.local`) | Vercel Production | Notes |
|---|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Required | Required | Project `shwzzyyxsukjrhqdpqsr` |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Required | Required | Public anon/publishable key |
| `NEXT_PUBLIC_APP_URL` | `http://localhost:3000` | `https://lifeos2027-eight.vercel.app` | Base app URL |
| `AI_PROVIDER` | `manual` or `groq` | `groq` (when enabled) | `manual` fallback always works |
| `GROQ_API_KEY` | Server-only | Server-only secret | Never `NEXT_PUBLIC_` |
| `GROQ_MODEL` | `openai/gpt-oss-20b` | `openai/gpt-oss-20b` | Configurable |
| `GROQ_WHISPER_MODEL` | `whisper-large-v3-turbo` | `whisper-large-v3-turbo` | Optional voice STT |
| `GOOGLE_CLIENT_ID` | Optional | Optional | Google Calendar OAuth |
| `GOOGLE_CLIENT_SECRET` | Optional | Optional | Server-only secret |
| `GOOGLE_REDIRECT_URI` | `http://localhost:3000/api/calendar/google/callback` | `https://lifeos2027-eight.vercel.app/api/calendar/google/callback` | Must match Google Cloud Console |
| `TOKEN_ENCRYPTION_KEY` | 64-hex-char AES-256-GCM key | Same key for prod (do not rotate casually) | Required for Google OAuth |
| `SUPABASE_SERVICE_ROLE_KEY` | Leave blank | Leave blank | Not used by app runtime |

---

## 8. Rollback Procedure

1. **Instant Rollback (Vercel)**: Open **Vercel → Deployments** → locate the previous healthy Production deployment → click **⋯ → Promote to Production**.
2. **Git Revert (Permanent)**: On a new branch from `main`, run `git revert <bad-commit-sha>`, open a PR, pass CI, and merge into `main`. Never force-push `main`.
3. **Database**: Migrations in `supabase/migrations/` are additive and idempotent. Never run destructive `DROP TABLE` rollbacks on production without a verified backup first.

---

## 9. Troubleshooting

- **CI `Playwright E2E` skips authenticated tests**: Verify `TEST_USER_A_*` and `TEST_USER_B_*` secrets exist in GitHub Actions settings.
- **Google Calendar `403 insufficientPermissions`**: Ensure `calendar.events` and `calendar.calendarlist.readonly` scopes are added in Google Cloud Console and re-consent with both checkboxes checked.
- **Token decrypt failed**: Confirm `TOKEN_ENCRYPTION_KEY` matches the exact key used when the user connected Google Calendar.
