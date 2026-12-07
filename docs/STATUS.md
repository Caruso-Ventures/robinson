# Status

_Last updated: 2026-12-07. **Phase 0 (scaffold and local environment) is done and merged to `main`.** Phase 1 hasn't started._

Setup and everyday commands are in the [README](../README.md). This file tracks what's built, what's verified, and what's next.

## What works

- pnpm monorepo with strict TypeScript, ESLint, Prettier and Vitest.
- `pnpm dev` starts everything:
  1. Colima, if Docker isn't reachable
  2. Mailpit (a `robinson-mailpit` container)
  3. Robinson's local Supabase on ports 55320–55329
  4. the web UI (:3100) and the fixture site (:4100)
- `apps/web`: Next.js 16 + Tailwind 4 + shadcn/ui shell. The home page shows whether each local service is up, plus the phase checklist. There's no data or auth yet.
- `apps/fixture-site` (see [its README](../apps/fixture-site/README.md)) has:
  - a home page with today's date and a rotating testimonial
  - about and resources pages (PNG images, two PDFs)
  - a contact form with validation
  - login, with a TOTP step for one seeded user
  - a signup that emails a verification link through Mailpit
  - a shop, cart and fake checkout (Stripe-style test cards)
  - a 404 page
  - `/__fixture/health` and `/__fixture/state`
- Supabase: `supabase/config.jsonc` (own ports, analytics container off), a baseline migration (enables `supabase_vault`, adds `robinson_meta` with RLS), and a placeholder seed.

## Verified

- `pnpm typecheck`, `pnpm lint`, `pnpm format:check`, `pnpm test` (13 unit tests) and `pnpm --filter @robinson/web build` all pass.
- `pnpm dev` was run end to end on 2026-12-07 on macOS with Colima:
  - Supabase started on the new ports and applied the migration and seed.
  - The status page showed all four services (Supabase API, Studio, Mailpit, fixture site) as up.
  - `pnpm services:down` stopped everything cleanly.
- **Not yet exercised by hand or by tests:** the fixture site's forms. Signup email, TOTP login and checkout have unit tests for their logic (TOTP, Luhn, password hashing, tokens) but no HTTP or browser tests. Phase 1's runner integration tests will cover them.

## Known issues / notes

- `pnpm peers check` warns that `eslint-config-next`'s React plugins declare ESLint ≤ 9; we're on ESLint 10. This is the create-next-app default, and linting works.
- On `supabase start`, the Supabase CLI suggests switching to its experimental "parallel local stack". We've deliberately not done that (see DECISIONS.md).
- The local Supabase keys `supabase start` prints are the public demo defaults, not secrets.

## Open questions still waiting on answers

From BRIEF §12. These don't block Phase 1.

- **First real site** to connect after Phase 2: its stack and repo URL.
- **Test email domain** for the production catch-all inbox. The placeholder is `qa.robinson.test`.
- **Analytics tools** beyond Vercel Analytics.
- **Slack channel** for run alerts (Phase 6).

## Next: Phase 1 (step runner, worker and live runs, no AI)

Branch: `phase-1/runner`. Done when you can click Run in the UI, watch steps stream in live, and open the trace for a failed step.

1. `packages/schema`: zod step schema (`goto`, `click`, `fill`, `select`, `check`, `press`, `hover`, `wait_for`, `assert`, `screenshot`, `set_var`, …), the target syntax (`role:`, `label:`, `text:`, `placeholder:`, `testid:`, `css:`) and templating (`{{env.*}}`, `{{params.*}}`, `{{vars.*}}`, `{{run.id}}`).
2. `packages/runner`: JSON steps → Playwright (Chromium), with templating. No AI imports. Integration tests against the fixture site.
3. Migrations for `sites`, `environments`, `tasks` (steps kind only), `runs`, `run_steps` and `run_artifacts`, plus a claim RPC using `FOR UPDATE SKIP LOCKED`. Generate DB types with `supabase gen types`.
4. `worker/`:
   - claims runs and inserts `run_steps` live
   - uploads screenshots and traces to Storage
   - sets the final status
   - handles cancellation and requeues stale `claimed` runs
5. UI:
   - sites and tasks lists
   - a list-form step editor
   - a Run button
   - a live run view (Supabase Realtime) with screenshots, errors and trace download
6. Seed: the fixture site as a site with a `local` environment, plus 3 tasks (home loads, contact form submits, nav links work).

Decide at the start of Phase 1: Phase 1 has no login, so how does the UI authenticate to Supabase before Phase 2 adds auth and RLS? Options: a local-only service-role server path, or anonymous auth. Present this as a design fork.
