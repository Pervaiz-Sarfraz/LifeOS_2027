# LifeOS 2027

A private, multi-tenant personal operating system built with **Next.js App Router**, **TypeScript (strict)**, **Tailwind CSS**, **Supabase PostgreSQL**, **Row Level Security (RLS)**, and optional **Groq AI** structured draft extraction.

> **Initial planning year:** 2027 (year-independent—no expiry or automatic reset).  
> **Default timezone:** `Asia/Karachi` (editable per user in Settings).

## Main Features

- **Dashboard**: Real database-derived priorities, task counts, habit completion, focus time, active goals, recent activity, and upcoming deadlines.
- **My Day**: Date-based activity timeline distinguishing `planned`, `completed`, and `not_completed` entries.
- **Goals & Milestones**: Milestone-based, numeric, and manual progress methods linked to editable life categories.
- **Tasks**: Today, Upcoming, Overdue, Completed, and All views with priorities and goal linking.
- **Habits**: Daily or selected-weekday recurrence, preserved historical logs, and truthful streak calculation.
- **Focus Room**: Start, pause, resume, interruption counter, and finish—calculated from persisted server timestamps so sessions survive refreshes.
- **Journal & Reflection**: Private daily check-ins (mood, energy, reflections) and journal entries excluded from AI by default.
- **AI Tracker**: Provider-independent adapter (`manual`, `groq`, future `ollama`). Produces **editable drafts validated by Zod**—nothing is saved until you confirm.
- **Vision Board, Finance, Calendar, Analytics, Reviews, Settings**: Full workspace-scoped modules with honest integration status for optional Google Calendar OAuth.
- **PWA**: Installable Web App Manifest, app icon, minimal offline shell, and clear online/offline banner.
- **Data Ownership**: One-click JSON export scoped strictly to your workspace.

## Tech Stack

- **Framework**: Next.js 16 (App Router), React 19, TypeScript (strict)
- **Styling**: Tailwind CSS v4, Radix UI primitives, Lucide icons
- **Forms & Validation**: React Hook Form, Zod, `date-fns` / `date-fns-tz`
- **Charts**: Recharts
- **Database & Auth**: Supabase PostgreSQL, Supabase Auth, Row Level Security
- **AI**: Groq API (`openai/gpt-oss-20b` default candidate) + permanent `manual` rule-based fallback
- **Testing**: Vitest, React Testing Library, Playwright

## Quick Start (Windows PowerShell)

```powershell
# 1. Install dependencies
npm install

# 2. Create local environment file
Copy-Item .env.example .env.local

# 3. Fill in NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY in .env.local
# 4. Apply migrations in supabase/migrations/ to your Supabase project

# 5. Start development server
npm run dev
```

Open http://localhost:3000.

## Documentation

- [Project Audit & Pre-Launch Report](docs/PROJECT-AUDIT-REPORT.md)
- [Design System (Lime Horizon)](docs/DESIGN.md)
- [Setup Guide (Windows + PowerShell)](docs/SETUP.md)
- [Database Schema & Migrations](docs/DATABASE.md)
- [Security, Multi-Tenancy & RLS](docs/SECURITY.md)
- [AI Integration (Groq & Manual Fallback)](docs/AI-INTEGRATION.md)
- [Deployment Guide](docs/DEPLOYMENT.md)
- [Testing Guide](docs/TESTING.md)
- Product & Architecture Specs: `docs/specs/`

## Commands

| Command | Purpose |
|---|---|
| `npm run dev` | Start Next.js dev server |
| `npm run typecheck` | Run strict TypeScript check |
| `npm run lint` | Run ESLint |
| `npm test` | Run Vitest unit & security tests |
| `npm run test:e2e` | Run Playwright end-to-end tests |
| `npm run build` | Production build |
