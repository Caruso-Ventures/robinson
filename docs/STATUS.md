# Status

_Last updated: 2026-12-02. Phase 0 (scaffold and local environment) is built on branch `phase-0/scaffold` and waiting for review._

## Running it

Prereqs: Node ≥ 24 (developed on 26), pnpm 12, Docker via Colima, Supabase CLI ≥ 3.5.

```sh
pnpm install
pnpm dev
```

`pnpm dev` does this:

1. Checks Docker; runs `colima start` if Docker isn't reachable.
2. `docker compose up -d mailpit`
3. `supabase start` (skipped if it's already running; the first run pulls images and takes a few minutes)
4. Runs the web UI and the fixture site in parallel with prefixed logs.

| Service         | URL                                                     |
| --------------- | ------------------------------------------------------- |
| Robinson UI     | http://127.0.0.1:3100                                   |
| Fixture site    | http://127.0.0.1:4100                                   |
| Mailpit         | http://127.0.0.1:8025                                   |
| Supabase API    | http://127.0.0.1:55321                                  |
| Supabase Studio | http://127.0.0.1:55323                                  |
| Postgres        | postgresql://postgres:postgres@127.0.0.1:55322/postgres |

The Robinson home page shows whether each service is up.

Other commands:

| Command              | What it does                                           |
| -------------------- | ------------------------------------------------------ |
| `pnpm services:down` | Stops Supabase and Mailpit (keeps database data)       |
| `pnpm db:reset`      | Re-applies migrations and `supabase/seed.sql`          |
| `pnpm test`          | Vitest across the workspace                            |
| `pnpm typecheck`     | `tsc` in every package (web runs `next typegen` first) |
| `pnpm lint`          | ESLint (root config + Next's config for the web app)   |
| `pnpm format`        | Prettier                                               |

## What works

- pnpm monorepo, TypeScript strict, ESLint, Prettier, Vitest.
- `apps/web`: Next.js + Tailwind + shadcn/ui shell with a local-services status page. `next build` passes.
- `apps/fixture-site` (see its README) has:
  - home page with today's date and a rotating testimonial
  - about and resources pages (PNG images, two PDFs)
  - a contact form with validation
  - login, with a TOTP step for one seeded user
  - signup that emails a verification link through Mailpit
  - shop, cart and fake checkout (Stripe-style test cards)
  - a 404 page
  - `/__fixture/health` and `/__fixture/state`
- Supabase project config (own ports) with a baseline migration and seed file.
- Mailpit in `docker-compose.yml`.

## Verified so far

- `pnpm typecheck`, `pnpm lint`, `pnpm test` (13 unit tests) and `pnpm --filter @robinson/web build` all pass.
- **Not yet run:** `pnpm dev` itself, meaning `supabase start` with the new ports, the Mailpit container, and the two dev servers. Per instructions, nothing was started against any site during this phase. The first time you run `pnpm dev`, check that the status page shows four green badges.

## Known issues / notes

- `pnpm peers check` warns that `eslint-config-next`'s React plugins declare ESLint ≤ 9; we're on ESLint 10. This is the create-next-app default and linting works.
- The fixture site has no HTTP-level tests yet, only pure unit tests. Runner integration tests against it come in Phase 1.

## Next: Phase 1 (step runner, worker and live runs, no AI)

- `packages/schema`: zod step schema (goto, click, fill, assert, …) and the target syntax (`role:`, `label:`, …).
- `packages/runner`: JSON steps → Playwright, with templating.
- Migrations: `sites`, `environments`, `tasks` (steps kind), `runs`, `run_steps`, `run_artifacts`, plus a claim RPC using `FOR UPDATE SKIP LOCKED`.
- `worker/`: claims runs, streams `run_steps`, uploads screenshots and traces to Storage, handles cancellation and stale claims.
- UI: sites and tasks lists, a list-form step editor, a Run button, a live run view (Realtime) and trace download.
- Seed: the fixture site plus 3 tasks (home loads, contact form submits, nav links work).
