# LifeOS 2027 — Architecture, Multi-Tenancy, and Security

**Status:** Baseline technical architecture  
**Architecture style:** Modular monolith with workspace-based multi-tenancy  
**Database:** PostgreSQL via Supabase  
**Application:** Next.js App Router + TypeScript

---

## 1. Architecture decisions

### 1.1 Use a modular monolith for the first release

Build one Next.js application with clearly separated feature modules and server-side services. Do not introduce microservices, queues, Redis, or a separate Express service in the MVP. These add operational complexity and potential cost without helping the first user workflows.

### 1.2 Workspace-based multi-tenancy

Use a workspace as the tenant boundary. Each user receives one personal workspace. Every tenant-owned record includes `workspace_id`.

Core entities:

- `profiles`: account-level display preferences linked to the authenticated Supabase user.
- `workspaces`: tenant container; `type` initially `personal`.
- `workspace_members`: maps authenticated users to workspaces and roles.
- Tenant-owned tables: goals, milestones, tasks, habits, logs, journal entries, activities, focus sessions, AI conversations, and financial records.

MVP roles:

- `owner`: full access to their personal workspace.

Future roles may include `admin`, `member`, and `viewer`, but do not implement sharing until required.

### 1.3 Request flow

1. Browser sends request with the Supabase-authenticated session.
2. Server validates the session.
3. Server resolves the active workspace from the user's memberships; never trust an arbitrary workspace ID by itself.
4. Server performs a scoped operation using the authenticated user's permissions.
5. PostgreSQL RLS independently checks that the user is an active member of the row's workspace.
6. Response returns only authorised data.

The frontend is not a security boundary.

## 2. Recommended stack

| Layer | Choice | Notes |
|---|---|---|
| Framework | Next.js App Router | UI and server routes in one codebase |
| Language | TypeScript | Strict mode enabled |
| Styling | Tailwind CSS | Responsive design tokens |
| UI components | shadcn/ui + Radix primitives | Accessible reusable controls |
| Icons | Lucide | Consistent icon system |
| Forms | React Hook Form | Form state |
| Validation | Zod | Shared input schemas |
| Database | PostgreSQL | Relational data and constraints |
| Backend platform | Supabase | Hosted Postgres, Auth, Storage |
| Auth | Supabase Auth | Email/password initially |
| Charts | Recharts | Add when analytics exists |
| PWA | Web App Manifest + service worker | Installable web experience |
| Testing | Vitest + React Testing Library + Playwright | Unit, component, and end-to-end tests |
| Version control | Git + private GitHub repository | Commit migrations and docs |

Do not add an ORM initially unless it solves a concrete problem. Supabase's typed client and SQL migrations are sufficient for the MVP. If an ORM is introduced later, keep RLS as the database security layer.

## 3. Data model

All tenant-owned tables must include:

- `id UUID PRIMARY KEY DEFAULT gen_random_uuid()`
- `workspace_id UUID NOT NULL REFERENCES workspaces(id)`
- `created_at TIMESTAMPTZ NOT NULL DEFAULT now()`
- `updated_at TIMESTAMPTZ NOT NULL DEFAULT now()` where updates occur

Use foreign keys and indexes. Prefer `ON DELETE RESTRICT` or soft archival for important historical records; do not cascade-delete a user's life history accidentally.

### 3.1 Core tables

#### profiles

- `id UUID PRIMARY KEY REFERENCES auth.users(id)`
- `display_name TEXT`
- `timezone TEXT NOT NULL DEFAULT 'Asia/Karachi'`
- `avatar_path TEXT NULL`
- `created_at`, `updated_at`

#### workspaces

- `id UUID PRIMARY KEY`
- `name TEXT NOT NULL`
- `slug TEXT NULL`
- `type TEXT NOT NULL CHECK (type IN ('personal','family','business'))`
- `created_by UUID REFERENCES auth.users(id)`
- `created_at`, `updated_at`

#### workspace_members

- `workspace_id UUID REFERENCES workspaces(id)`
- `user_id UUID REFERENCES auth.users(id)`
- `role TEXT NOT NULL CHECK (role IN ('owner','admin','member','viewer'))`
- `status TEXT NOT NULL DEFAULT 'active'`
- `joined_at TIMESTAMPTZ DEFAULT now()`
- Composite primary key `(workspace_id, user_id)`

#### life_categories

- `id`, `workspace_id`
- `name TEXT NOT NULL`
- `icon TEXT NULL`, `color TEXT NULL`
- `sort_order INTEGER DEFAULT 0`
- `archived_at TIMESTAMPTZ NULL`

#### goals

- `id`, `workspace_id`, `category_id`
- `title TEXT NOT NULL`, `description TEXT NULL`
- `priority TEXT`, `status TEXT`
- `start_date DATE NULL`, `target_date DATE NULL`
- `progress_type TEXT CHECK (progress_type IN ('milestones','numeric','manual'))`
- `target_value NUMERIC NULL`, `current_value NUMERIC NULL`, `unit TEXT NULL`
- `manual_progress NUMERIC NULL`
- `archived_at TIMESTAMPTZ NULL`

#### milestones

- `id`, `workspace_id`, `goal_id`
- `title TEXT NOT NULL`, `description TEXT NULL`
- `due_date DATE NULL`, `status TEXT`, `sort_order INTEGER DEFAULT 0`
- `completed_at TIMESTAMPTZ NULL`

#### tasks

- `id`, `workspace_id`, `goal_id NULL`, `milestone_id NULL`
- `title TEXT NOT NULL`, `description TEXT NULL`
- `priority TEXT`, `status TEXT`
- `due_at TIMESTAMPTZ NULL`, `completed_at TIMESTAMPTZ NULL`
- `archived_at TIMESTAMPTZ NULL`

#### habits

- `id`, `workspace_id`, `category_id NULL`
- `title TEXT NOT NULL`, `description TEXT NULL`
- `frequency JSONB NOT NULL` (validated recurrence configuration)
- `target_value NUMERIC NULL`, `unit TEXT NULL`
- `is_active BOOLEAN DEFAULT true`

#### habit_logs

- `id`, `workspace_id`, `habit_id`
- `log_date DATE NOT NULL`
- `completed BOOLEAN NOT NULL DEFAULT false`
- `value NUMERIC NULL`, `notes TEXT NULL`
- Unique constraint `(habit_id, log_date)`

#### daily_logs

- `id`, `workspace_id`, `log_date DATE NOT NULL`
- `mood_score SMALLINT NULL`, `energy_score SMALLINT NULL`
- `reflection TEXT NULL`, `gratitude TEXT NULL`
- Unique constraint `(workspace_id, log_date)`

#### activity_entries

- `id`, `workspace_id`, `daily_log_id NULL`, `goal_id NULL`, `task_id NULL`
- `title TEXT NOT NULL`, `description TEXT NULL`
- `activity_type TEXT`, `status TEXT`
- `occurred_at TIMESTAMPTZ NULL`, `duration_minutes INTEGER NULL`
- `quantity NUMERIC NULL`, `unit TEXT NULL`
- `source TEXT NOT NULL CHECK (source IN ('manual','ai_chat','focus_timer','calendar','integration'))`
- `source_metadata JSONB NULL`

#### focus_sessions

- `id`, `workspace_id`, `task_id NULL`, `goal_id NULL`
- `started_at TIMESTAMPTZ NOT NULL`, `ended_at TIMESTAMPTZ NULL`
- `status TEXT NOT NULL`, `interruption_count INTEGER DEFAULT 0`
- `notes TEXT NULL`
- Duration is calculated from timestamps; do not trust a client-supplied duration.

#### journal_entries

- `id`, `workspace_id`
- `title TEXT NULL`, `content TEXT NOT NULL`
- `entry_type TEXT`, `entry_date DATE NULL`
- `created_at`, `updated_at`

#### mood_logs

- `id`, `workspace_id`
- `mood_score SMALLINT NULL`, `energy_score SMALLINT NULL`
- `note TEXT NULL`, `recorded_at TIMESTAMPTZ NOT NULL`

#### ai_conversations and ai_messages

- Both include `workspace_id`.
- Conversation has title and timestamps.
- Message has conversation ID, role, content, and optional structured metadata.
- Keep AI history separate from canonical life records.

### 3.2 Phase 2 tables

- `vision_items`: workspace, title, description, image path, category, linked goal, target date, sort order.
- `financial_goals`: workspace, title, currency, target amount, target date, status.
- `savings_transactions`: workspace, financial goal, amount NUMERIC, transaction type, date, notes.
- `calendar_connections`: workspace, provider, encrypted token reference, connection status.
- `calendar_events`: workspace, provider event ID, start/end, title, sync metadata.
- `weekly_reviews`: workspace, week start, reflection, summary, selected metrics.
- `ai_insights`: workspace, type, content, evidence references, generated timestamp.

## 4. Tenant isolation and Row Level Security

### 4.1 Mandatory rules

- Enable RLS on every table exposed through Supabase APIs.
- Every tenant-owned row has a non-null `workspace_id`.
- SELECT, INSERT, UPDATE, and DELETE policies must independently enforce workspace membership.
- INSERT policies must check the workspace membership of the authenticated user.
- UPDATE policies must check both the old row and proposed row remain in an authorised workspace (`USING` and `WITH CHECK`).
- Use `auth.uid()` as the authenticated identity.
- Never accept a client-provided `user_id` as proof of identity.
- Use composite foreign keys where useful to prevent a row in Workspace A from referencing a parent row in Workspace B. For example, ensure `(workspace_id, goal_id)` references the same workspace's goal.
- Test with at least two real test users and multiple workspaces.

### 4.2 Example membership predicate

The following is a conceptual SQL predicate for a policy; adapt it to each table and test it in migrations:

```sql
exists (
  select 1
  from public.workspace_members wm
  where wm.workspace_id = <table>.workspace_id
    and wm.user_id = auth.uid()
    and wm.status = 'active'
)
```

Create a carefully reviewed helper function if needed to avoid policy recursion. If using a `SECURITY DEFINER` helper, set a fixed safe `search_path`, restrict execution privileges, and review it for privilege escalation. Do not blindly copy security-definer examples.

### 4.3 Workspace creation

Create workspace and owner membership through a trusted server-side onboarding operation or a carefully secured database function/trigger. The client must not be able to create a workspace and nominate an arbitrary user as owner. Ensure account creation is idempotent so retries do not create duplicate personal workspaces.

### 4.4 Active workspace resolution

For MVP, users have one personal workspace. Resolve it from the authenticated user's active membership. Do not let a query parameter such as `?workspace_id=...` grant access. If multiple workspaces are introduced later, the selected ID is only a selector; membership and RLS still authorise it.

## 5. API and service boundaries

Use Next.js Route Handlers / Server Actions for server operations. Organise business logic into feature services.

Suggested modules:

- `auth`: session and onboarding.
- `workspaces`: membership and active workspace resolution.
- `goals`: goals and milestones.
- `tasks`: task lifecycle.
- `habits`: recurrence and habit logs.
- `activities`: daily activity records.
- `focus`: focus session lifecycle.
- `journal`: private entries.
- `ai`: provider adapter, extraction, validation, draft confirmation.

Every mutation should:
1. Validate session.
2. Resolve workspace membership.
3. Validate input with Zod.
4. Execute a scoped database operation.
5. Rely on RLS as a second enforcement layer.
6. Return a minimal response.

## 6. AI architecture

### 6.1 Provider-independent design

Create an interface such as `AIProvider` with methods for structured extraction and optional summarisation. Keep provider-specific code behind adapters. The application must continue to work when no AI provider is configured.

### 6.2 Safe activity extraction

Flow:

1. User submits text.
2. Server checks authentication and workspace.
3. AI receives only the text and minimal context needed.
4. Model returns schema-constrained candidate activities.
5. Zod validates the response.
6. UI displays editable drafts.
7. User confirms.
8. Server rechecks permissions and persists records.

AI must not execute arbitrary SQL or receive the Supabase service-role key. Do not let the model choose a workspace ID or user ID. The server supplies trusted identifiers after authentication.

### 6.3 Privacy controls

- Do not send journal content or financial records to AI by default.
- Make AI submission explicit and visible.
- Do not store provider secrets in the database as plaintext.
- Avoid retaining raw prompts longer than needed unless the user chooses to save the conversation.
- Make it clear that AI-generated observations are suggestions, not verified facts.

## 7. Time and historical data

- Store event timestamps as `TIMESTAMPTZ` in UTC.
- Store the user's IANA timezone in `profiles.timezone`.
- Calculate a user's local day using that timezone, not the server timezone.
- Store date-only values such as target dates as `DATE`.
- Preserve historical records when goals, categories, or habits are archived or edited.
- Use database migrations for every schema change; do not rely on manual production dashboard edits.

## 8. Security test plan

Create at least two test accounts: User A and User B. Create one workspace for each.

Required negative tests:

1. User A cannot SELECT User B's goals by guessing their UUID.
2. User A cannot INSERT a record into User B's workspace.
3. User A cannot UPDATE or DELETE User B's records.
4. User A cannot move their own record into User B's workspace by changing `workspace_id`.
5. User A cannot attach a task in Workspace A to a goal in Workspace B.
6. User A cannot read User B's journal or AI conversations.
7. Unauthenticated requests cannot read private data.
8. A disabled or removed membership loses access.
9. Server actions reject a forged workspace ID.
10. Storage paths and policies prevent cross-workspace file access.

Run tests against the actual RLS-enabled database, not only mocked frontend components.

## 9. Operational safeguards

- Keep `.env.local` out of Git.
- Commit `.env.example` with variable names but no secrets.
- Use separate development and production Supabase projects only if free-tier project limits permit; otherwise use a local Supabase development environment and one hosted test project carefully.
- Enable dependency updates and basic vulnerability checks.
- Add rate limits to authentication-sensitive and AI endpoints where feasible.
- Limit request sizes and validate uploaded file types and sizes.
- Provide JSON/CSV export and documented deletion flow.
- Keep independent backups; the free hosted database tier may not include automatic backups.

## 10. Suggested repository layout

```text
lifeos-2027/
├── public/
│   ├── icons/
│   └── manifest.webmanifest
├── src/
│   ├── app/
│   │   ├── (auth)/
│   │   ├── (app)/
│   │   └── api/
│   ├── components/
│   │   ├── layout/
│   │   ├── dashboard/
│   │   ├── goals/
│   │   ├── tasks/
│   │   ├── habits/
│   │   ├── ai/
│   │   └── shared/
│   ├── features/
│   ├── lib/
│   │   ├── supabase/
│   │   ├── auth/
│   │   ├── validation/
│   │   └── ai/
│   ├── services/
│   ├── types/
│   └── hooks/
├── supabase/
│   ├── migrations/
│   └── seed.sql
├── tests/
│   ├── unit/
│   ├── e2e/
│   └── security/
├── docs/
├── .env.example
├── .gitignore
└── README.md
```

## 11. Architecture decision summary

- Start as a modular monolith.
- Use workspace-based multi-tenancy from the first migration.
- Put `workspace_id` on all tenant-owned records.
- Enforce isolation with RLS and server-side authorisation.
- Give each new user one private workspace.
- Keep sharing and multiple workspace UX out of the MVP.
- Keep AI optional and provider-independent.
- Preserve data history and use migrations.
