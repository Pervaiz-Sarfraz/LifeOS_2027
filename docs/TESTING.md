# LifeOS 2027 — Testing Guide

## Available Test Suites

1. **Unit Tests (Vitest)**:
   - `tests/unit/date-utils.test.ts` — timezone boundaries (`Asia/Karachi`), habit recurrence & streaks, focus timer elapsed seconds, goal progress methods.
   - `tests/unit/validation-and-ai.test.ts` — Zod validation, manual AI fallback extraction, intention-never-completed rule, milestone drafts.
2. **Security / RLS Isolation Tests (Vitest + live Supabase)**:
   - `tests/security/rls-isolation.test.ts` — two-user cross-tenant isolation test (SELECT, INSERT, UPDATE, composite FK link rejection, unauthenticated denial).
3. **End-to-End Smoke Tests (Playwright)**:
   - `tests/e2e/smoke.spec.ts` — landing page, login/signup forms, `/api/health`.

## Commands (Windows PowerShell)

```powershell
# TypeScript strict check
npm run typecheck

# ESLint
npm run lint

# Unit tests (+ RLS suite if credentials are set)
npm test

# Production build
npm run build

# Playwright E2E (requires Chromium browser installed)
npx playwright install chromium
npm run test:e2e
```

## Running the Live Two-User RLS Test

Create two real test users in your Supabase project, then run:

```powershell
$env:NEXT_PUBLIC_SUPABASE_URL="https://YOUR_PROJECT.supabase.co"
$env:NEXT_PUBLIC_SUPABASE_ANON_KEY="YOUR_ANON_KEY"
$env:TEST_USER_A_EMAIL="usera@example.com"
$env:TEST_USER_A_PASSWORD="strong-password-a"
$env:TEST_USER_B_EMAIL="userb@example.com"
$env:TEST_USER_B_PASSWORD="strong-password-b"
npm test
```
