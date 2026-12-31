# LifeOS 2027 — Product Requirements Document

**Document status:** Baseline specification  
**Product:** LifeOS 2027  
**Product type:** Multi-tenant personal life-management platform  
**Initial audience:** Private beta; first user is the product owner  
**Primary platform:** Responsive web application / installable PWA  
**Initial planning year:** 2027; the application itself is year-independent

---

## 1. Product vision

LifeOS is a personal operating system that helps each person organise their life, record what they actually do, connect daily actions to longer-term goals, review progress, and decide what to improve next.

It is not just a calendar, habit tracker, or to-do list. It combines personal planning, activity capture, goals, focus sessions, journaling, financial targets, and optional AI-assisted reflection.

The platform is multi-tenant: many people may use the same deployed application, but each person's workspace and records must remain private from every other person unless a future, explicit sharing feature grants access.

## 2. Product goals

1. Help each user turn long-term aspirations into measurable goals, milestones, and daily actions.
2. Make daily activity capture fast through conversational input, quick actions, and selected integrations.
3. Preserve a trustworthy history of plans, activities, decisions, reflections, and progress.
4. Help users identify gaps between what they planned and what they actually did.
5. Support a private, mobile-friendly experience that can be used for years.
6. Provide a real-world project through which the founder can improve full-stack engineering, PostgreSQL, SaaS security, PWA, and AI integration skills.
7. Start with free/open-source tools and avoid required paid services in the MVP.

## 3. Non-goals for the MVP

- No public social feed or public profiles.
- No workspace sharing or family collaboration in the first release.
- No bank account connections or automatic financial transactions.
- No promise to monitor all activity on a user's phone or computer.
- No medical diagnosis, mental-health diagnosis, or financial advice.
- No paid AI dependency.
- No native iOS or Android application; use a responsive PWA first.
- No complex gamification or single universal "life score" that pretends to measure a person's worth.

## 4. Users, tenants, and privacy model

### 4.1 Initial user experience

- Anyone permitted by the registration policy can create an account during the private beta.
- Each newly registered user receives one private personal workspace.
- The workspace owner is automatically added as its first member with the `owner` role.
- Users can access only workspaces where they have an active membership.
- Workspace sharing is disabled in the MVP.

### 4.2 Future-ready workspace model

The data model should support future workspace types such as `personal`, `family`, and `business`, without implementing collaboration yet. A user may eventually belong to more than one workspace, but all data access must be scoped to the currently selected workspace.

### 4.3 Privacy requirements

- A user must never see another tenant's goals, tasks, journals, financial data, activity logs, AI conversations, or files.
- Hiding another tenant's data in the frontend is not sufficient. Database Row Level Security (RLS) is mandatory.
- Every tenant-owned row must have a `workspace_id`.
- Server-side actions must validate the authenticated user and workspace membership.
- Never expose a Supabase service-role key in browser code.
- AI providers receive only the minimum data needed for the specific request.
- Journal and financial content must not be sent to AI by default.
- Users should be able to export their data and request account/data deletion.

## 5. Life dimensions

Seed these as editable default categories for each new workspace:

1. Career and income
2. AI engineering and learning
3. Financial independence
4. Discipline and productivity
5. Health and fitness
6. Personal life and family
7. Travel and experiences
8. Business and entrepreneurship

Users may rename, reorder, recolour, archive, or add categories. Do not hard-code category names into business logic.

## 6. MVP functional requirements

### 6.1 Authentication and onboarding

- Sign up, sign in, sign out, and password reset.
- Create a private workspace after successful account creation.
- Set display name and timezone; initial default timezone is `Asia/Karachi`, editable by the user.
- Show a short onboarding flow to select life dimensions and create an initial goal.
- Do not require users to complete every onboarding question before using the app.

### 6.2 Dashboard

Show data for the currently selected workspace and the user's local date:

- Today's three priority tasks.
- Tasks completed / outstanding.
- Habit completion for today.
- Focus time recorded today.
- Recent activity entries.
- Upcoming due dates.
- Active goal and milestone progress.
- Quick actions: add task, log activity, start focus, record mood, add journal entry.

All figures must be derived from saved records. Do not ship fake production statistics.

### 6.3 Goals and milestones

A goal includes title, description, life category, priority, status, start date, target date, progress method, optional target/current values, and notes.

A goal can contain milestones. A milestone can have tasks. A task may optionally reference a goal and/or milestone.

Supported goal progress methods:

- `milestones`: derive progress from milestone completion.
- `numeric`: compare current value to target value.
- `manual`: user explicitly sets progress.

Do not count unrelated completed tasks toward a goal's progress.

### 6.4 Tasks

- Create, edit, complete, reopen, archive, and delete tasks.
- Set priority, due date, status, optional goal, optional milestone, and notes.
- Support overdue, today, upcoming, and completed views.
- Keep completion timestamps and change history where practical.

### 6.5 Habits

- Create habits with a title, category, recurrence rule, optional target value/unit, and active status.
- Support daily and selected weekdays in the MVP.
- Record a separate completion/log row for each date.
- Editing or archiving a habit must not erase past logs.
- Show streaks only when calculated from actual records and the configured recurrence.

### 6.6 My Day and activity timeline

- Show a date-specific timeline of activities and events.
- Allow manual activity entries with title, type, description, start/end or duration, related goal, and source.
- Support source values such as `manual`, `ai_chat`, `focus_timer`, and `integration`.
- Distinguish completed, planned, and not-completed activities.
- Never turn a future intention into a completed activity.

### 6.7 Conversational activity capture

- User enters natural-language text describing what happened or what is planned.
- AI extraction returns structured draft records, not direct database writes.
- User can edit, remove, or confirm each proposed record.
- Server validates every field and workspace permission before persistence.
- If date, duration, quantity, or status is ambiguous, ask a clarification or preserve it as unknown; do not invent values.
- Keep a clear distinction between facts supplied by the user and AI-generated interpretations.
- Provide a non-AI manual logging path at all times.

### 6.8 Focus room

- Start, pause, resume, and finish a focus session.
- Optionally link the session to a task and goal.
- Store timestamps and calculate duration from timestamps, not from a browser interval alone.
- Allow interruption count and notes.
- Recover an active session after refresh or reopening the app.

### 6.9 Journal and daily reflection

- Create, edit, and delete private journal entries.
- Entry types: daily reflection, gratitude, idea, lesson, challenge, future-self letter, general.
- Daily check-in can include mood, energy, what went well, what was difficult, and tomorrow's priority.
- Journal entries are private and excluded from AI processing unless the user explicitly chooses to submit selected text.

### 6.10 PWA and mobile experience

- Responsive desktop, tablet, and mobile layouts.
- Installable manifest and app icons.
- Basic offline shell and clear offline state.
- Do not silently queue sensitive writes without explaining sync state.
- Push notifications are optional and must be opt-in; browser support varies.

## 7. Phase 2 and later features

- Vision board with image cards linked to goals.
- Travel map / globe and destination list.
- Financial goal jars, manual savings contributions, income and expense tracking.
- Weekly and monthly reviews.
- Analytics and trends across life dimensions.
- AI Life Coach that explains observations using recorded evidence.
- Google Calendar integration, with explicit OAuth consent.
- Optional health/activity integrations where platform permissions and APIs allow.
- Optional shared family/business workspaces with roles and invitations.
- Annual review/archive and year-independent historical timeline.

## 8. Main navigation

- Dashboard
- My Day
- Goals
- Tasks
- Habits
- Focus Room
- Journal
- AI Tracker
- Calendar (later / integration-dependent)
- Vision Board (Phase 2)
- Finance (Phase 2)
- Analytics (Phase 2)
- Reviews (Phase 2)
- Settings

## 9. Primary workflows

### Morning planning
1. Open dashboard.
2. Review yesterday's open tasks and today's calendar items.
3. Select up to three priorities.
4. Break priorities into tasks if needed.
5. Begin the day.

### Activity capture
1. Open AI Tracker or quick-add.
2. Enter what happened in natural language or use a quick action.
3. Review extracted draft activities.
4. Correct any errors.
5. Confirm and save.
6. Dashboard and relevant goal views recalculate from saved records.

### Goal creation
1. Create a goal and choose a life category.
2. Define why it matters and a target date if known.
3. Choose progress method.
4. Add milestones.
5. Create tasks for the next milestone.
6. Review progress weekly.

### Evening reflection
1. Review the day's activity timeline.
2. Mark tasks accurately.
3. Record mood and energy if desired.
4. Write what went well and what needs improvement.
5. Prepare tomorrow's priorities.

## 10. UX and visual direction

- Dark futuristic appearance, but prioritise readability and long-session comfort.
- Suggested palette: near-black background, dark slate surfaces, emerald/teal primary accent, muted secondary text.
- Use restrained glow, gradients, and animation; avoid visual noise.
- Desktop: persistent sidebar and content area.
- Mobile: compact bottom navigation or collapsible navigation, large touch targets, quick-add access.
- Accessibility: keyboard navigation, visible focus states, semantic controls, sufficient contrast, reduced-motion support.

## 11. MVP acceptance criteria

The MVP is ready for personal daily use when:

1. A user can register and sign in securely.
2. A private workspace is created automatically.
3. Two test users cannot read or modify each other's workspace records, even by changing IDs or calling APIs directly.
4. A user can create goals, milestones, tasks, and habits.
5. A user can record daily activities and reflections.
6. A user can run and recover focus sessions.
7. The AI tracker can create editable drafts and only save after confirmation.
8. Dashboard metrics reflect persisted data.
9. History survives refresh, sign-out, and sign-in.
10. The app works on a mobile browser and can be installed as a PWA.
11. Data export and account deletion paths are documented.
12. Database migrations and security policies are committed to version control.

## 12. Product principles

- Build the smallest useful version and use it daily.
- Prefer trustworthy records over impressive but inaccurate scores.
- Do not make every field mandatory.
- Keep manual logging available if AI or integrations fail.
- Make privacy and tenant isolation foundational, not a later enhancement.
- Keep the product year-independent; 2027 is the initial planning year, not an expiry date.
