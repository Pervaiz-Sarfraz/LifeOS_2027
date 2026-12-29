# LifeOS 2027 — AI Integration Guide

## Architecture

LifeOS uses a provider-independent `AIProvider` interface (`src/lib/ai/`):

- **`manual` (default & permanent fallback)**: Local rule-based parser. Zero external API calls, works offline.
- **`groq` (initial hosted provider)**: Calls `https://api.groq.com/openai/v1/chat/completions` strictly from server-side code using `GROQ_API_KEY` and `GROQ_MODEL` (default: `openai/gpt-oss-20b`).
- **`ollama` (reserved optional future adapter)**: Not required for MVP.

## Confirmation Workflow

Every AI extraction follows this strict flow:
1. User enters natural language in `/ai-tracker`.
2. `/api/ai/extract` authenticates the session and resolves `workspace_id`.
3. Only minimal task-specific context is sent (never journal entries, mood logs, or financial records by default).
4. Model returns JSON, parsed and strictly validated with Zod (`aiExtractionResponseSchema`).
5. UI renders **editable drafts** (`activity`, `task`, or `milestone`).
6. User reviews, edits, removes, or confirms.
7. `/api/ai/confirm` re-validates session, workspace, and Zod schemas before writing to PostgreSQL.

## Rate Limits & Errors

Groq free-tier limits are subject to change; check your Groq Console Limits page. When rate-limited (`429`), missing a key, or offline, the UI displays a clear message and manual logging remains available.
