# LifeOS 2027 — Local Setup Guide (Windows PowerShell & VS Code)

This guide is written for Windows users using PowerShell and VS Code.

## 1. Prerequisites

- Node.js LTS (v20+ recommended; verified with v24.14.1)
- Git
- VS Code
- A free Supabase account (https://supabase.com/) or local Docker Desktop + Supabase CLI
- Optional: A free Groq API key (https://console.groq.com/)

## 2. Open the Project and Install Dependencies

```powershell
cd D:\Planner
npm install
```

## 3. Configure Environment Variables

Copy the template:

```powershell
Copy-Item .env.example .env.local
```

Open `.env.local` in VS Code and fill in:

```env
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=YOUR_SUPABASE_ANON_OR_PUBLISHABLE_KEY
SUPABASE_SERVICE_ROLE_KEY=
AI_PROVIDER=manual
GROQ_API_KEY=
GROQ_MODEL=openai/gpt-oss-20b
OLLAMA_BASE_URL=http://localhost:11434
OLLAMA_MODEL=
```

> **Security:** Never commit `.env.local`. Never prefix `GROQ_API_KEY` or `SUPABASE_SERVICE_ROLE_KEY` with `NEXT_PUBLIC_`.

## 4. Create a Supabase Project & Apply Migrations

1. Go to https://supabase.com/dashboard and create a new **Free** project.
2. Open **Project Settings → API** and copy:
   - **Project URL** → `NEXT_PUBLIC_SUPABASE_URL`
   - **anon / publishable key** → `NEXT_PUBLIC_SUPABASE_ANON_KEY`
3. Open **SQL Editor** in Supabase and run the migrations in order:
   1. `supabase/migrations/20261229000001_core_schema.sql`
   2. `supabase/migrations/20261229000002_rls_and_provisioning.sql`

   Or, if you have the Supabase CLI installed:

   ```powershell
   npx supabase login
   npx supabase link --project-ref YOUR_PROJECT_REF
   npx supabase db push
   ```

4. Under **Authentication → URL Configuration**, add:
   - Site URL: `http://localhost:3000`
   - Redirect URL: `http://localhost:3000/auth/callback`

## 5. Run the Application

```powershell
npm run dev
```

Visit `http://localhost:3000`, create an account, and confirm that your private workspace and 8 default life categories are automatically provisioned.

## 6. Optional: Enable Groq AI

1. Create a free API key in https://console.groq.com/keys.
2. In `.env.local`, set:

   ```env
   AI_PROVIDER=groq
   GROQ_API_KEY=gsk_your_real_key_here
   GROQ_MODEL=openai/gpt-oss-20b
   ```

3. Restart `npm run dev`.
4. Open **AI Tracker** and test: `"I studied React for two hours today."`

If `GROQ_API_KEY` is blank or Groq is rate-limited, LifeOS automatically falls back to `manual` mode and all core planner features keep working.
