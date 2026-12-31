# Tomorrow Fixes

## Database and transactional AI

- Apply the missing `public.ai_request_receipts` table and the transactional RPC functions required by the AI analyze/apply/confirm flow. The current idempotency migration exists in `supabase/migrations/20261230000001_ai_request_idempotency.sql`, but the remote Supabase project has not been migrated and the E2E run reported that the receipt table is absent from the schema cache.
- Do not run or reset Supabase migrations as part of the checkpoint workflow. Validate the migration locally or against an approved non-production target before applying it.
- Complete and verify transactional AI persistence with caller-scoped RLS checks. Retries must not duplicate conversations, messages, activities, goals, milestones, completed tasks, mood logs, or daily summaries.
- Preserve request-level idempotency across analyze, apply, and confirm. Ensure partial failures do not return a success-shaped result or clear the UI draft after committed server-side changes.

## Groq structured-output reliability

- Replace or supplement JSON-object mode with a strict JSON Schema wire contract that matches the application data model, or otherwise harden normalization and validation.
- Cover truncation, malformed JSON, schema mismatch, missing fields, enum mismatch, invalid nested fields, and provider response-body diagnostics with regression tests.
- Add a completion-token budget and inspect `finish_reason` so truncated responses are reported distinctly instead of becoming generic parse failures.
- Re-test Groq using a provider configuration that is safe for development and does not require production credentials in CI.

## AI persistence and idempotency

- Verify conversation/message creation, receipt lookup, apply replay protection, and confirm replay protection together rather than independently.
- Add exact cleanup for AI conversations/messages and daily-summary test data.
- Confirm rejected Voice Manager drafts do not leave persisted conversations or orphaned messages.

## Dashboard metric corrections

- Reconcile dashboard mood/energy scale handling. Existing validation and core schema use 1-5, while dashboard copy and classifications currently describe a 1-10 scale and classify valid 1-5 values as low.
- Replace bounded-fetch counts that can under-report workspaces with query/aggregation behavior that reports all applicable records.
- Re-run dashboard metric tests and E2E assertions after the scale and aggregation fixes.

## Remote Supabase authentication and E2E connectivity

- Confirm the configured remote Supabase auth endpoint is reachable from the Playwright browser and that test-user credentials remain valid.
- Investigate the intermittent/remote `Failed to fetch` authentication behavior independently from application route failures.
- Re-run the complete E2E suite after database migrations and auth connectivity are healthy.

## Six original Playwright failures

The original investigation identified six failures:

1. **Dashboard greeting role mismatch:** the test expected a heading for the greeting, but the greeting is rendered as paragraph text.
   - Verification: not yet verified in the latest full run; the navigation test failed later at the Journal route, so the suite did not establish a clean pass/fail result for every assertion in that test.
2. **Goals stale `div.rounded-xl` locator:** the test used a shared-card styling locator that no longer matched.
   - Verification: fixed in [tests/e2e/app-flows.spec.ts](../tests/e2e/app-flows.spec.ts) by using `[data-slot="card"]`; the Goals E2E test passed in the latest run.
3. **Habits stale `div.rounded-xl` locator:** the same shared-card styling mismatch.
   - Verification: fixed in [tests/e2e/app-flows.spec.ts](../tests/e2e/app-flows.spec.ts); the Habits E2E test passed.
4. **My Day stale `div.rounded-xl` locator:** the same shared-card styling mismatch.
   - Verification: fixed in [tests/e2e/app-flows.spec.ts](../tests/e2e/app-flows.spec.ts); the My Day E2E test passed.
5. **Journal stale `div.rounded-xl` locator:** the same shared-card styling mismatch.
   - Verification: fixed in [tests/e2e/app-flows.spec.ts](../tests/e2e/app-flows.spec.ts); the Journal E2E test passed.
6. **Vision Board stale `div.rounded-xl` locator:** the shared-card styling mismatch affected the Vision Board card.
   - Verification: fixed in [tests/e2e/phase2-flows.spec.ts](../tests/e2e/phase2-flows.spec.ts) and/or replaced with accessible/card-slot selection; the Vision Board E2E test passed.

The latest local Playwright run completed 23/25 tests successfully. The remaining failures were:

- Navigation test at `tests/e2e/app-flows.spec.ts:71`: the run reached `/focus` and did not reach the expected `/journal` URL within the test timeout.
- Voice Manager test at `tests/e2e/voice-manager.spec.ts:25`: the analysis review did not appear, and server logs reported that `public.ai_request_receipts` is missing from the schema cache.

## Remaining production deployment blockers

- Missing remote Supabase receipt table and transactional RPC functions.
- Groq structured-output reliability and response-schema conformance not fully proven.
- AI persistence, idempotency, and partial-failure behavior not fully proven end-to-end.
- Dashboard metric scale and aggregation corrections outstanding.
- Remote Supabase authentication/E2E connectivity must be stable.
- Playwright navigation failure and Voice Manager failure must be resolved and re-run.
- Production environment secrets and URLs must be configured in Vercel and Supabase without exposing server-only values.
- Apply all approved migrations to the intended environment only after explicit verification; no database migration or reset was performed for this checkpoint.
- Review CI workflow status and Vercel Preview deployment output after the checkpoint push.
