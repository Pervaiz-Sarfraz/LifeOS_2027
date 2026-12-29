# LifeOS 2027 — Zero-Cost Stack, Alternatives, and Build Roadmap

**Budget target:** PKR 0 / USD 0 recurring cost for development and initial personal use  
**Important:** Free-tier limits and terms can change. A zero-cost prototype is achievable; unlimited, always-on, production SaaS for many users cannot be guaranteed at zero cost.

---

## 1. Zero-cost strategy

Build and validate the product with free plans and open-source software. Avoid paid services until a real usage limit or product requirement makes one necessary.

Keep the app useful without AI, external integrations, custom domains, or paid notifications. The core planner must work with manual entry and local browser features.

## 2. Recommended stack and free alternatives

| Need | Primary choice | Free alternative / fallback | Cost notes |
|---|---|---|---|
| Editor | VS Code | VSCodium | Free |
| Framework | Next.js | React + Vite | Open source |
| Language | TypeScript | JavaScript | Free |
| Styling | Tailwind CSS | CSS Modules | Free |
| UI | shadcn/ui | Radix UI / native components | Free/open source |
| Forms | React Hook Form | Native forms | Free |
| Validation | Zod | Valibot | Free/open source |
| Database | Supabase PostgreSQL | Local PostgreSQL; Neon free tier as an alternative to evaluate | Supabase free tier has storage, egress, project and inactivity limits |
| Authentication | Supabase Auth | Auth.js with self-managed database | Supabase Auth included in free tier within quotas |
| File storage | Supabase Storage | Local storage for development; Cloudflare R2 has limited free allowance if available under current terms | Avoid large image uploads in MVP |
| Hosting | Cloudflare Workers/Pages | Vercel Hobby for personal non-commercial use | Check current terms before public/commercial use |
| Source control | GitHub private repo | Codeberg | Free options |
| Charts | Recharts | CSS/SVG charts | Free/open source |
| Icons | Lucide | Inline SVG | Free/open source |
| AI | Groq API free tier (`openai/gpt-oss-20b` as the initial candidate) | Ollama local model; manual logging / rule-based parser | Groq free access is quota-limited and model availability can change; Ollama needs local hardware |
| Browser notifications | PWA Web Notifications | In-app reminders | Browser permission required; delivery is not guaranteed |
| Calendar | Google Calendar API | Built-in planner calendar | API quotas are generally available without a per-event fee, but OAuth and policy requirements apply |
| Email | Supabase default auth email during development | Manual login/testing; configure a free SMTP provider only if its current terms fit | Custom domain/email may cost money |
| Domain | Provider subdomain | `*.workers.dev` or provider subdomain | Custom domain usually costs money |
| CI | GitHub Actions | Local scripts | Private repository hosted-runner quotas may apply |

## 3. Hosting recommendation

### Option A — Cloudflare for a public-facing free deployment

Evaluate Cloudflare Workers with the supported Next.js deployment adapter (for example, the OpenNext Cloudflare adapter) and use the free Workers allowance. This is a good candidate if the project later becomes publicly accessible, but verify framework compatibility and current platform terms before committing to the deployment design.

Official references:
- Cloudflare Workers pricing: https://developers.cloudflare.com/workers/platform/pricing/
- Cloudflare Workers limits: https://developers.cloudflare.com/workers/platform/limits/

### Option B — Vercel Hobby for personal development

Vercel Hobby is convenient for Next.js previews and personal prototypes. Its Hobby plan is limited to personal, non-commercial use under Vercel's terms. Do not assume it is suitable for a commercial SaaS, paid users, or a monetised public product.

Official references:
- Vercel Hobby plan: https://vercel.com/docs/plans/hobby
- Vercel terms: https://vercel.com/legal/terms

### Recommendation

- Local development: Next.js on your Windows machine.
- Initial private demo: Cloudflare or Vercel Hobby only within the relevant plan terms.
- If allowing public signups, review hosting terms before launch. Prefer a deployment option whose free plan permits the intended use.
- Keep deployment configuration portable so hosting can be changed later.

## 4. Database recommendation and limits

Supabase is the recommended starting point because it combines PostgreSQL, authentication, storage, and Row Level Security.

The current published Supabase Free plan includes (check the live pricing page before relying on these figures):

- $0 monthly price.
- 500 MB database size per project.
- 1 GB file storage.
- 5 GB uncached and 5 GB cached egress as listed in current pricing materials.
- Up to 50,000 monthly active users in the published free tier.
- Free projects may be paused after one week of inactivity.
- Free plan does not include automatic backups.

Official reference: https://supabase.com/pricing

Practical safeguards:
- Keep uploaded images out of the MVP or resize/compress them.
- Avoid storing unnecessary AI prompt history.
- Export database data regularly.
- Keep a local SQL migration history in Git.
- Monitor database size and egress.
- Do not treat a free hosted database as your only backup.

Alternative: use local PostgreSQL through Docker/Supabase CLI for development. A hosted alternative such as Neon may be evaluated if Supabase free limits become unsuitable; compare current free quotas, pause behaviour, authentication needs, and RLS capabilities before migrating.

## 5. AI without spending money — Groq first, Ollama optional

LifeOS will use AI as an optional assistant, not as a requirement for core planning. The initial hosted provider will be **Groq API**, using its free developer tier where the selected model is eligible. This is a better starting point than local inference for the current development machine: no model download, no local GPU requirement, and a simple HTTPS API.

### What AI will do in LifeOS

Start with narrow, useful workflows and add more only after the core planner works:

1. **Conversational activity capture:** turn messages such as “I studied React for 90 minutes” into a structured activity draft.
2. **Task capture:** extract a task, optional due date, priority, and related goal from natural language. Ambiguous dates or intent must be shown for clarification rather than guessed.
3. **Daily planning:** suggest a realistic order for today's tasks using only the relevant task and goal data.
4. **Goal breakdown:** propose milestones and next actions for a goal; the user reviews and edits the suggestions.
5. **Daily/weekly reviews:** summarise selected activity, habit, focus, and task records. These summaries must be based on actual stored records, not invented statistics.
6. **AI coach (later phase):** answer questions using only context the user explicitly chooses to share with the assistant.

AI output is always a **draft**. The user reviews and confirms it before any database write. AI must never mark activities complete merely because a sentence mentions an intention, and must never directly execute SQL or mutate records.

### Provider strategy

Create a provider-independent `AIProvider` interface so the app's features do not depend on Groq-specific code. Implement providers behind server-side adapters:

- **`groq` — initial hosted provider:** send requests to Groq from a Next.js server route/server action using the Groq SDK or its OpenAI-compatible API. Keep the API key on the server only.
- **`ollama` — optional local provider:** later, allow a user to run Ollama on their own computer and connect to its local API. No per-request hosted API bill, but the model consumes that computer's RAM/CPU/GPU and storage. It is not a cloud service for the deployed PWA; a remote user's browser cannot use the developer's local Ollama instance.
- **`manual` — permanent fallback:** manual forms, quick buttons, and rule-based helpers. The planner must remain fully usable when no AI provider is configured, offline, rate-limited, or unavailable.

The provider adapter should expose a small internal contract, for example `generateStructuredOutput({ task, input, schema })`. Keep model-specific request formatting, retry handling, and error mapping inside the adapter. Validate all model output with Zod on the server before presenting a draft or saving anything.

### Initial Groq model choice

Use **`openai/gpt-oss-20b` as the first model to test** for activity/task extraction and structured JSON output. It is listed by Groq with JSON object/schema modes and tool-use capabilities. Test it against real LifeOS examples before making it the default for every workflow.

Potential alternatives to evaluate in Groq Console:

- `openai/gpt-oss-120b` — larger model for tasks that genuinely need stronger reasoning; likely unnecessary for simple extraction.
- `qwen/qwen3.8-27b` — preview model with text/image input and JSON modes; use for experiments, not as a critical production dependency while it remains preview.

**Do not hard-code model availability or free access as a guarantee.** Groq's catalogue, free-plan quotas, preview status, and model IDs can change. Before implementation and periodically afterwards, check the current model catalogue and the account's own Limits page. As checked on 2026-12-29, Groq's published free-plan limits page lists `openai/gpt-oss-20b` and `openai/gpt-oss-120b` with a base allowance of 10 requests/minute, 100 requests/day, 8K tokens/minute, and 200K tokens/day. Treat these as indicative published limits, not a promise: the account dashboard is authoritative and limits may change.

Official Groq references:
- Models and model IDs: https://console.groq.com/docs/models
- GPT-OSS 20B model details: https://console.groq.com/docs/model/openai/gpt-oss-20b
- Rate limits and free-plan limits: https://console.groq.com/docs/rate-limits
- Tool/function calling: https://console.groq.com/docs/tool-use/overview
- API overview: https://console.groq.com/docs/overview
- Groq Console/API key management: https://console.groq.com/

### Privacy, security, and tenant isolation

- Call Groq only from trusted server-side code. Never put `GROQ_API_KEY` in `NEXT_PUBLIC_*` variables, browser bundles, client components, or Git.
- Derive the authenticated user and `workspace_id` from the verified session and database membership. Never trust tenant IDs supplied by the model or accept model-generated user/workspace IDs.
- Send only the minimum task-specific context needed for the request. Do not send the full workspace database.
- Journal entries, private reflections, mood notes, and financial records are excluded from AI context by default. Add explicit, granular opt-in before using any of these categories.
- Treat user text and retrieved records as untrusted content. Instructions inside a journal, task, or imported text must not override system rules or authorise actions.
- AI may suggest a task, activity, milestone, or summary; normal server validation, authorisation, and RLS still apply. AI output never bypasses tenant security.
- Avoid storing raw prompts and completions unless needed for a user-visible conversation feature. Define retention and deletion behaviour before enabling conversation history.
- Handle rate-limit and provider errors gracefully. Show a retry message or switch to manual capture; never silently drop user input.

### Ollama option (later, optional)

- Website: https://ollama.com/
- Run a small supported model locally and test performance before selecting it.
- No per-token API invoice, but local CPU/RAM/GPU resources and disk space are required.
- Local inference is private to the machine by default, but model quality and speed depend on hardware.
- Keep Ollama as an alternative adapter, not a prerequisite for building or using LifeOS.

### AI implementation rule

The MVP must be useful with `AI_PROVIDER=manual`. Once manual capture works, implement Groq as the first AI provider. If no key is configured, Groq is rate-limited, or the provider is down, disable AI actions gracefully and keep all manual planner features working. Do not promise unlimited free AI or rely on promotional credits.

## 6. Features that may cost money and free alternatives

| Potential cost | Why it costs | Free-first alternative |
|---|---|---|
| Custom domain | Domain registration/renewal | Provider subdomain |
| Hosted AI API | Model inference tokens | Manual capture or local Ollama |
| SMS reminders | Telecom delivery | PWA/in-app notifications |
| WhatsApp integration | Business API/provider charges | No WhatsApp integration in MVP |
| Transactional email | Reliable email delivery | Default auth email for development; free SMTP only if permitted and reliable |
| Image storage | Storage and bandwidth | No images in MVP; compress and limit uploads later |
| Automated backups | Managed backup retention | Scheduled manual `pg_dump` exports stored securely in more than one place |
| Premium hosting | Always-on compute and scale | Free-tier hosting within terms and quotas |
| Google Play / App Store | Developer accounts and publishing | Installable PWA; no store listing |
| Banking integration | Provider/API access and compliance | Manual income, expense, and savings entry |
| Monitoring | Hosted observability | Provider free dashboards and local logs |

## 7. Realistic zero-cost boundary

A small personal project and early private beta can often operate within free quotas. There is no honest guarantee that a multi-user application with unlimited storage, AI, uptime, email, backups, and traffic will remain free forever.

The following may force an upgrade or redesign:

- Supabase free project inactivity pause.
- Database/storage/egress quota exhaustion.
- Hosting free-tier terms that do not permit commercial use.
- AI inference demand beyond local hardware or free API limits.
- Need for reliable custom email, custom domain, or SMS.
- Need for managed backups, high availability, or support.

Set usage alerts where available and never enable paid overages unintentionally. Keep billing disabled or spending caps configured where the provider supports them.

## 8. Development tools and setup

Install:

- Node.js LTS.
- Git.
- VS Code.
- Docker Desktop only if using local Supabase/PostgreSQL containers.
- Supabase CLI.
- A modern browser.

Create a private GitHub repository named `lifeos-2027`.

Suggested initial dependencies:

```bash
npx create-next-app@latest lifeos-2027 --typescript --tailwind --eslint --app --src-dir --import-alias "@/*"
cd lifeos-2027
npm install @supabase/supabase-js @supabase/ssr zod react-hook-form @hookform/resolvers lucide-react date-fns
npx shadcn@latest init
```

Add charting and PWA packages only when those features are implemented. Avoid installing libraries just because they appear in the long-term architecture.

## 9. Environment variables

Create `.env.local` and keep it out of Git:

```env
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
AI_PROVIDER=manual
GROQ_API_KEY=
GROQ_MODEL=openai/gpt-oss-20b
OLLAMA_BASE_URL=http://localhost:11434
OLLAMA_MODEL=
```

Notes:
- The Supabase anon/publishable key is intended for client use when RLS is correctly configured.
- The service-role key is server-only and bypasses RLS; do not use it for ordinary user requests. Prefer the authenticated user's session for tenant-scoped queries.
- `GROQ_API_KEY` is server-only. Never prefix it with `NEXT_PUBLIC_`, expose it to client code, or commit it.
- `GROQ_MODEL` is configurable so a model can be changed without editing application logic. Check Groq's current model catalogue and your account's free-tier limits before selecting a model.
- Do not commit real secrets. Add matching empty names to `.env.example` only.
- If no server-side admin operation requires the service-role key, do not configure it at all.

## 10. Build roadmap

### Milestone 0 — Product and repository setup

- Create private repository.
- Add the three project documentation files.
- Create Next.js TypeScript app.
- Add formatting, linting, and environment templates.
- Commit the initial scaffold.

**Deliverable:** clean application starts locally and is version-controlled.

### Milestone 1 — Database and tenant security

- Start Supabase project or local Supabase environment.
- Create migrations for profiles, workspaces, workspace_members, categories, goals, milestones, tasks, habits, and logs.
- Enable RLS on all tenant-owned tables.
- Implement secure workspace provisioning.
- Create two test users and verify cross-tenant denial.

**Deliverable:** authenticated users have isolated workspaces and secure database policies.

### Milestone 2 — Core planner

- Build dark responsive application shell.
- Build dashboard.
- Build goals and milestones.
- Build tasks and habits.
- Build My Day and manual activity capture.
- Build journal and daily reflection.

**Deliverable:** useful planner without AI.

### Milestone 3 — Focus and conversational capture

- Build timestamp-based focus timer.
- Add provider abstraction with `manual` and `groq` adapters; keep `ollama` optional for a later milestone.
- Configure Groq server-side with `GROQ_API_KEY` and a configurable `GROQ_MODEL`.
- Test `openai/gpt-oss-20b` for structured activity/task extraction; compare alternatives only if quality or quota requires it.
- Add structured activity extraction.
- Add editable draft confirmation.
- Add manual fallback.

**Deliverable:** user can record activities conversationally without losing control of what is saved.

### Milestone 4 — PWA and deployment

- Add manifest and icons.
- Implement installability and responsive navigation.
- Add offline shell and clear sync behaviour.
- Deploy within the selected host's free-plan terms.
- Test on desktop and phone.

**Deliverable:** installable, remotely accessible personal planner.

### Milestone 5 — Daily use and refinement

Use the MVP for at least one week. Record where data entry feels annoying, which metrics are useful, and which screens are unnecessary. Simplify before adding more modules.

### Phase 2

- Vision board.
- Savings jars and manual finance tracker.
- Calendar integration.
- Weekly/monthly reviews.
- Analytics and AI coaching.
- Optional health data integrations.

### Phase 3

- Workspace invitations and collaboration.
- Family/business workspace roles.
- More integrations.
- Advanced export and backup automation.
- Public launch only after a security and hosting-terms review.

## 11. Suggested learning outcomes

Build the project as a practical learning path:

| Project work | Skills gained |
|---|---|
| Next.js app shell | App Router, layouts, server/client components |
| Supabase auth | Sessions, cookies, OAuth concepts |
| Workspace model | Multi-tenant SaaS architecture |
| RLS policies | PostgreSQL security and authorisation |
| Goals/tasks | Relational modelling and CRUD |
| Activity timeline | Time zones, event modelling, history |
| Focus timer | Browser lifecycle and timestamp correctness |
| AI extraction | LLM APIs, structured outputs, validation, provider abstraction, rate-limit handling |
| PWA | Manifest, service worker, offline UX |
| Deployment | CI/CD, environment variables, production debugging |
| Security tests | Threat modelling and tenant isolation |

## 12. Definition of done for zero-cost MVP

- No paid API is required to use core planning features.
- The application can run locally without any paid service.
- Hosted deployment uses a free plan whose terms permit the intended use.
- Database use stays within the selected free tier.
- AI can be disabled without breaking the app.
- No custom domain, SMS, paid email, or app-store account is required.
- Two-user tenant-isolation tests pass.
- Manual backup/export process is documented and tested.
- All secrets remain outside source control.

## 13. Official pricing and policy references

Check these pages immediately before deployment because plan quotas and terms can change:

- Supabase pricing: https://supabase.com/pricing
- Supabase billing: https://supabase.com/docs/guides/platform/billing-on-supabase
- Cloudflare Workers pricing: https://developers.cloudflare.com/workers/platform/pricing/
- Cloudflare Workers limits: https://developers.cloudflare.com/workers/platform/limits/
- Vercel Hobby plan: https://vercel.com/docs/plans/hobby
- Vercel terms: https://vercel.com/legal/terms
- GitHub plans: https://docs.github.com/en/get-started/learning-about-github/githubs-plans
- Groq models: https://console.groq.com/docs/models
- Groq rate limits: https://console.groq.com/docs/rate-limits
- Groq tool use: https://console.groq.com/docs/tool-use/overview
- Groq Console: https://console.groq.com/
- Ollama: https://ollama.com/

---

## Final recommendation

Build LifeOS as a workspace-based, multi-tenant modular monolith using Next.js, TypeScript, Supabase PostgreSQL, Supabase Auth, and RLS. Keep AI optional and provider-independent. Start with manual activity capture, goals, tasks, habits, journal, and focus sessions; then add Groq as the first hosted AI provider using `openai/gpt-oss-20b` as the initial model to test. Keep Ollama as an optional future adapter and manual mode as a permanent fallback. Deploy only within the chosen provider's free-plan terms. Treat free tiers as constrained development infrastructure, not a promise of unlimited free SaaS hosting.
