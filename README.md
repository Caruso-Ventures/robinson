# Robinson

Caruso Ventures' internal tool for testing the websites we own. You point it at a site and run reusable tests built from **personas**, **credentials**, **tasks** and **scenarios**. It shows live progress, keeps history, and reports what broke and what changed. Plain browser checks come first; AI is an optional layer on top.

**Where it is now:** Phase 0 of 6 is done. That's the scaffold: monorepo, local services, the Robinson web shell, and a **fixture site** to test against. Phase 1 (the step runner, worker and live runs) is next. See [docs/STATUS.md](docs/STATUS.md).

| Doc                                                        | Read it for                                                                              |
| ---------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| [docs/BRIEF.md](docs/BRIEF.md)                             | The goals, principles, data model, safety rules and phase-by-phase plan. **Start here.** |
| [docs/STATUS.md](docs/STATUS.md)                           | What works today, what's verified, known issues, and the exact next steps                |
| [docs/DECISIONS.md](docs/DECISIONS.md)                     | Every design decision so far and why                                                     |
| [apps/fixture-site/README.md](apps/fixture-site/README.md) | The local test site: pages, fake accounts, test cards                                    |

## Getting started

### 1. Prerequisites (macOS)

| Tool         | Version                        | Install                                      |
| ------------ | ------------------------------ | -------------------------------------------- |
| Node.js      | ≥ 24 (we use 26; see `.nvmrc`) | `brew install node` or nvm/fnm               |
| pnpm         | 12                             | `npm i -g pnpm` (Node 26 has no corepack)    |
| Docker       | any                            | `brew install colima docker && colima start` |
| Supabase CLI | ≥ 3.5                          | `brew install supabase/tap/supabase`         |

Docker Desktop works too. You don't need the `docker compose` plugin.

### 2. Install and run

```sh
git clone https://github.com/Caruso-Ventures/robinson.git
cd robinson
pnpm install
pnpm dev
```

`pnpm dev` starts Colima if Docker isn't running, then starts Mailpit and Robinson's local Supabase, then runs both apps. The first run downloads the Supabase Docker images and takes a few minutes; after that it starts in seconds.

Open **http://127.0.0.1:3100**. The home page should show four green **up** badges. If one is red, see [Troubleshooting](#troubleshooting).

| Service              | URL                                                       |
| -------------------- | --------------------------------------------------------- |
| Robinson UI          | http://127.0.0.1:3100                                     |
| Fixture site         | http://127.0.0.1:4100                                     |
| Mailpit (test inbox) | http://127.0.0.1:8025                                     |
| Supabase Studio      | http://127.0.0.1:55323                                    |
| Supabase API         | http://127.0.0.1:55321                                    |
| Postgres             | `postgresql://postgres:postgres@127.0.0.1:55322/postgres` |

Robinson uses its own port range on purpose, so it runs alongside any other local Supabase project you have on the default 543xx ports.

### 3. Everyday commands

| Command              | What it does                                                       |
| -------------------- | ------------------------------------------------------------------ |
| `pnpm dev`           | Start services and both apps (Ctrl-C stops the apps)               |
| `pnpm services:down` | Stop Supabase and Mailpit (database data is kept)                  |
| `pnpm db:reset`      | Rebuild the local database from migrations and `supabase/seed.sql` |
| `pnpm test`          | Unit tests (Vitest)                                                |
| `pnpm typecheck`     | TypeScript in every package                                        |
| `pnpm lint`          | ESLint                                                             |
| `pnpm format`        | Prettier                                                           |

Run `pnpm typecheck && pnpm lint && pnpm test` before you push.

## Repo layout

```
apps/
  web/            Robinson UI: Next.js 16 (App Router), Tailwind 4, shadcn/ui
  fixture-site/   small Express site Robinson tests itself against; never deployed
packages/         (Phase 1+) schema, runner, content, providers, agents
worker/           (Phase 1) claims queued runs, drives Playwright, streams results
supabase/         config.jsonc, migrations/, seed.sql
scripts/          services-up.sh / services-down.sh
docs/             BRIEF, STATUS, DECISIONS
```

Packages are created in the phase that needs them, so `packages/` and `worker/` don't exist yet. The planned layout is in BRIEF §4.

## How we work

- **The brief is the plan.** Build phases in order (BRIEF §9), one branch per phase (`phase-1/runner`, …). Each phase stops for review before the next one starts. Where the brief leaves a decision open, ask before building it.
- **Keep the docs current as you go:** update `docs/STATUS.md` at the end of every working session, and add a line to `docs/DECISIONS.md` for any decision someone might later ask "why?" about.
- **Commit small working steps** with clear messages, and open a PR into `main` when a phase is ready for review.
- **Hard rules** (from the brief; these aren't style preferences):
  - `packages/runner` never imports anything AI-related. Non-AI tests must run with no AI dependencies installed.
  - Secrets never reach a model, a log, `run_steps`, a snapshot, an error message or an unredacted trace.
  - Production is read-only unless a run gets an explicit, audited override.
  - **Don't point Robinson at any real site until Phase 2's safety work is done.** Use the fixture site until then.
  - Postgres is the queue. No Redis, Kafka or microservices.
- **This repo is public.** Never commit secrets or real site credentials. `.env*` is gitignored except `.env.example`, and site credentials go in Supabase Vault (Phase 2).

## Troubleshooting

- **Docker not reachable:** run `colima start` (or start Docker Desktop), then `pnpm dev` again.
- **Port already in use:** something else is on 3100, 4100, 8025, 1025 or 55320–55329. Find it with `lsof -iTCP:<port> -sTCP:LISTEN`. The Supabase ports are set in `supabase/config.jsonc`.
- **Supabase shows "down" on the status page:** run `supabase status`. If it isn't running, use `pnpm services:up`. To start from a clean database, use `pnpm db:reset`.
- **Emails from the fixture site aren't arriving:** check Mailpit at http://127.0.0.1:8025. The fixture sends SMTP to `127.0.0.1:1025`.
- **`LayoutProps` type errors in the web app:** run `pnpm typecheck`, which runs `next typegen` first to generate the route types.
