# LifeOS 2027 — Database Architecture & Migrations

All schema changes live in version-controlled SQL migrations under `supabase/migrations/`.

## Migrations

1. `20261229000001_core_schema.sql` — Tables, constraints, composite foreign keys, indexes, and `updated_at` triggers.
2. `20261229000002_rls_and_provisioning.sql` — Security-definer helper functions, RLS enablement, explicit CRUD policies on every table, and idempotent user workspace provisioning (`on_auth_user_created` trigger + `ensure_my_workspace()` RPC).

## Core Tables

| Table | Purpose |
|---|---|
| `profiles` | Account display name, IANA timezone (`Asia/Karachi` default), onboarding & AI privacy preferences |
| `workspaces` | Tenant boundary (`personal`, `family`, `business`) |
| `workspace_members` | Maps users to workspaces & roles (`owner`, `admin`, `member`, `viewer`) |
| `life_categories` | Editable default 8 life dimensions seeded per workspace |
| `goals` | Long-term goals (`milestones`, `numeric`, or `manual` progress) |
| `milestones` | Ordered checkpoints linked to a goal in the same workspace |
| `tasks` | Action items linked optionally to a goal/milestone |
| `habits` | Recurring daily or selected-weekday habits |
| `habit_logs` | One log row per `(habit_id, log_date)` — preserved when habit is archived |
| `daily_logs` | One daily check-in per `(workspace_id, log_date)` |
| `activity_entries` | Timeline entries distinguishing `planned`, `completed`, `not_completed` |
| `focus_sessions` | Server-timestamped deep work sessions |
| `journal_entries` | Private reflections (excluded from AI by default) |
| `mood_logs` | Timestamped mood and energy readings |
| `ai_conversations` / `ai_messages` | Optional AI conversation history |

## Phase 2 Tables

- `vision_items`
- `financial_goals`
- `savings_transactions`
- `income_entries`
- `expense_entries`
- `weekly_reviews`
- `calendar_connections`
- `calendar_events`
- `ai_insights`

## Cross-Tenant Referential Integrity

Parent tables define `UNIQUE (workspace_id, id)`. Child tables use composite foreign keys `(workspace_id, parent_id) REFERENCES parent(workspace_id, id)`. PostgreSQL itself rejects any attempt to link a task, milestone, activity, or focus session to a goal in another workspace.

## Time Handling

- Event and audit timestamps use `TIMESTAMPTZ` in UTC.
- Calendar dates (`log_date`, `activity_date`, `entry_date`, `target_date`) use `DATE`.
- Date-based UI views compute the user's local day using `profiles.timezone`.
