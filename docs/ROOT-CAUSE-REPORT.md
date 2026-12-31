# LifeOS 2027 Root Cause Report

## Investigation scope

This report records the evidence established before implementation for the AI Tracker pipeline, persistence behavior, dashboard metrics, and the six reported Playwright failures. The working tree already contained uncommitted product, style, dashboard, AI, and test changes at investigation start; those changes are being preserved.

## AI Tracker extraction

- `src/lib/ai/groq-provider.ts` requests `response_format: { type: "json_object" }`. That mode guarantees JSON syntax, not conformance to the application Zod schemas. The provider then parses JSON and applies strict Zod validation, so a syntactically valid response with a missing, nullable, enum, or nested-field mismatch is rejected.
- The provider does not set a completion-token budget or inspect `finish_reason`. Long daily updates can be truncated before parsing, and the current exception path does not distinguish truncation from malformed JSON or schema validation.
- Groq request failures currently discard the provider's response body and retain only the status code. Validation errors expose a generic message without useful field paths.
- Provider selection is explicitly controlled by `AI_PROVIDER` and the presence of `GROQ_API_KEY` in `src/lib/ai/index.ts`. The checked-in workspace environment is configured for Groq, so a manual-provider report is more consistent with a stale or differently configured running process than with the source fallback logic.
- Current Groq documentation lists `openai/gpt-oss-20b` as supporting strict JSON Schema mode. Strict mode requires every property to be required and objects to set `additionalProperties: false`; the current application schemas are not directly suitable as that wire contract. JSON Object mode only guarantees valid JSON syntax. See [Groq Structured Outputs](https://console.groq.com/docs/structured-outputs).

## Persistence and duplicate handling

- `src/app/api/ai/analyze/route.ts` creates a conversation after analysis and inserts its messages in a separate request. It accepts no idempotency key and ignores message-insert errors, so request retries can create duplicate conversations or an orphan conversation.
- `src/app/api/ai/apply/route.ts` performs multiple entity writes independently. Retrying after a partial write can duplicate activities, goals, milestones, completed tasks, and mood logs. Some writes have natural-key upserts, but there is no request-level replay protection.
- Apply can return HTTP 200 with `success: false` after earlier mutations already committed, and appends a confirmed conversation message even when there are errors. The review UI checks only `res.ok`, then clears its draft; partial failure is therefore presented as complete.
- `src/app/api/ai/confirm/route.ts` similarly writes selected drafts in a loop without transaction or request identity.
- Workspace RLS and composite workspace foreign keys are present in the existing Supabase migrations. Any transaction or idempotency function must retain those caller-scoped checks and must not use a service-role shortcut.
- The authenticated Voice Manager E2E test rejects its draft after `/api/ai/analyze` has already persisted the conversation. Its rejection clears client state but does not remove the conversation/messages. Focus E2E data also lacks exact-record cleanup.

## Dashboard

- Mood and energy are constrained to values from 1 through 5 in `src/lib/validation/schemas.ts` and the core migration, while dashboard insight text describes scores as `/10` and classifies values up to 5 as low. Every valid score is therefore shown on the wrong scale and classified as low.
- Dashboard summaries are computed from bounded row fetches (including tasks and goals), so counts can under-report a workspace with more records than the fetch limit.
- Daily summary persistence is present in the existing uncommitted changes to the review panel and apply route. It needs to remain intact while the apply path is made atomic and retry-safe.

## Playwright failures

- The greeting expected as a `heading` in `tests/e2e/app-flows.spec.ts` is a paragraph in `src/components/dashboard/mood-sky-banner.tsx`; the page's actual `h1` has different text.
- Goals, Habits, My Day activity, Journal, and Vision Board tests scope their actions using `div.rounded-xl`. The shared `Card` root in `src/components/ui/card.tsx` now uses `rounded-2xl`, while the requested controls remain present with accessible names. The stale styling-based locator prevents those tests from finding the controls. Task CRUD still has its own `rounded-xl` row, so its locator is not affected by this shared-card change.
- The local E2E attempt did not reach those app assertions. Authentication failed first with a browser `Failed to fetch` alert while calling the configured remote Supabase auth service. The run was stopped after confirming repeated login failures; it did not produce a valid pass/fail baseline for all 25 tests.
- Generated Playwright failure snapshots contained filled login form values. The artifacts from this investigation's run were removed and must not be shared.

## Implementation and verification status

Root causes above are established from repository source, current test artifacts, and the installed schema constraints. Fixes and regression coverage are in progress. Full E2E verification remains dependent on the configured remote Supabase authentication endpoint being reachable from the Playwright browser.
