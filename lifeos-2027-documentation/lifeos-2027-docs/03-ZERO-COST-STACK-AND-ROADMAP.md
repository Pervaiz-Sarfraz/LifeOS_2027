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
| AI | Local Ollama model | Manual logging / rule-based parser | Local inference has no per-request API bill but requires adequate hardware |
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

## 5. AI without spending money

AI APIs are the most likely source of recurring cost. Do not make them mandatory for the product.

### Recommended design

Create an `AIProvider` interface. The application should support:

1. `manual` mode: user logs activities using forms and quick buttons.
2. `local` mode: optional Ollama model running on the user's computer.
3. `hosted` mode: optional external model API if a genuinely free quota is available and the user configures a key.

### Ollama option

- Website: https://ollama.com/
- Run a supported small model locally.
- No per-token API invoice, but local CPU/RAM/GPU resources are required.
- Model quality and speed depend on hardware.
- Do not assume the user's current laptop can run a large model comfortably; test a small model first.

### AI implementation rule

AI returns structured draft data. The user reviews and confirms it. The server validates the result and then saves records. If no model is configured, the rest of LifeOS must still work.

Avoid depending on promotional API credits or free model endpoints with unstable limits. Treat them as optional experiments, not a production foundation.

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
OLLAMA_BASE_URL=http://localhost:11434
OLLAMA_MODEL=
```

Notes:
- The Supabase anon/publishable key is intended for client use when RLS is correctly configured.
- The service-role key is server-only and bypasses RLS; do not use it for ordinary user requests. Prefer the authenticated user's session for tenant-scoped queries.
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
- Add AI provider abstraction.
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
| AI extraction | Structured outputs, validation, provider abstraction |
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
- Ollama: https://ollama.com/

---

## Final recommendation

Build LifeOS as a workspace-based, multi-tenant modular monolith using Next.js, TypeScript, Supabase PostgreSQL, Supabase Auth, and RLS. Keep AI optional and provider-independent. Start with manual activity capture, goals, tasks, habits, journal, and focus sessions. Deploy only within the chosen provider's free-plan terms. Treat free tiers as constrained development infrastructure, not a promise of unlimited free SaaS hosting.
