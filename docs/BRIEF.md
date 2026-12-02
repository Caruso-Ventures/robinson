# Robinson — Build Brief

> **Robinson** is Caruso Ventures' internal website testing tool. This file lives at `~/projects/robinson/docs/BRIEF.md`. It is the source of truth for goals, direction and build order. Where it leaves a decision open, **ask before building**.

---

## 0. Your role and how to work with me

You are the lead engineer building **Robinson**, an internal web-testing tool for Caruso Ventures, starting in **local development only**. Work in small, reviewable steps:

- At the start, ask me the **Open questions** (section 12) before scaffolding anything they affect.
- Work **one phase at a time** (section 9). At the end of each phase, stop, show me how to run it, and list what's next. Don't start the next phase until I say so.
- Prefer boring, well-documented choices. When you hit a real design fork, give me 2–3 options with a recommendation, then wait.
- Keep a running `docs/DECISIONS.md` (decision, date, why) and a `docs/STATUS.md` (what works, what's next, known issues).
- Commit after each working step with clear messages.

---

## 1. Goal

Build an **internal tool for testing the websites we own**. A user points it at a site and runs reusable tests built from **personas**, **credentials**, **tasks** and **scenarios**. It shows live progress, keeps history, and reports what broke and what changed.

It is a **standalone test-suite tool**, not a CI/CD gate. Pre-deploy testing is just one use: point it at a preview URL.

It must:

- Run **tests that need no AI** first and cheaply (most tests). AI is an optional layer for writing, exploring, triage and repair.
- Let users **build, save, reuse, parameterize and re-run** personas, credentials, tasks and scenarios, both private ("my stuff") and shared with the team.
- Provide a **UI** for creating and editing these (form and list editors first; drag/drop later), with AI help to fill in or generate them.
- Show **live progress** of runs and keep full history.
- Optionally **link a site's repo** for more context: better generated tests, and tying failures and content changes to commits.
- Capture **content snapshots** (copy, metadata, links, assets) on each crawl and report **what changed since the last run**.
- Handle the real-world side effects of testing live sites safely (section 6).

We **build, not buy**. But we don't rebuild solved problems: use Playwright for the browser, the Claude Agent SDK for the agent loop, Supabase for database, auth, realtime and storage, and Supabase Vault for secrets.

---

## 2. Principles (apply these to every decision)

1. **Plain checks first, AI optional.** If a task doesn't need AI, the worker never calls a model. Every run records its AI cost; a run with no AI shows `$0.00`.
2. **AI output turns into plain scripts.** When an AI task succeeds, save what it did as a replayable script. Later runs use the script, and AI is used again only if the script fails.
3. **Secrets never reach a model, a log or the UI.** The model only sees placeholders.
4. **Production is read-only unless explicitly allowed.** Tasks declare their side effects; environments declare which side effects they allow.
5. **Runs are reproducible.** Every run stores a snapshot of exactly what it ran (task, scenario and persona versions, parameters, environment, minus secret values).
6. **Not locked in.** Any scenario can be exported as plain Playwright test code to git.
7. **Swappable parts.** Model provider (Claude or Ollama), inbox provider (Mailpit or catch-all domain) and secrets backend each sit behind an interface.
8. **One person can maintain it.** Keep the code small and simple. Avoid clever abstractions and early generalization.

---

## 3. Tech stack

- **Language:** TypeScript everywhere, `strict: true`. Validate all JSON shapes with **zod**.
- **Monorepo:** pnpm workspaces.
- **UI:** Next.js (App Router) + Tailwind + shadcn/ui. Use dnd-kit later for reordering and drag/drop.
- **Backend:** Supabase. Run the stack locally with `supabase start` (Docker): Postgres, Auth, Realtime, Storage, Vault (`supabase_vault`). Manage schema with migrations in `supabase/migrations` and a seed file.
- **Browser automation:** Playwright (Chromium first; Firefox and WebKit later).
- **Checks:** `@axe-core/playwright` (accessibility), Lighthouse (performance and SEO, via chrome-launcher or a maintained Playwright wrapper), `pixelmatch` + `pngjs` (visual diff), an in-house link crawler.
- **Email for tests:** Mailpit in Docker locally, behind an `InboxProvider` interface.
- **TOTP:** `otplib`.
- **AI (Phase 5+):** `@anthropic-ai/claude-agent-sdk` + Playwright MCP (`@playwright/mcp`). Choose the model per agent through config. Support `ANTHROPIC_BASE_URL` so a local Ollama can stand in.
- **Testing the tool itself:** Vitest for units. Add a tiny local **fixture site** (`apps/fixture-site`) with forms, a login, a fake checkout, an email flow and dynamic content, so every feature can be tested without touching real sites.

---

## 4. Repo layout

```
robinson/
  apps/
    web/             Next.js UI
    fixture-site/    small local site used to test the tool itself
  packages/
    schema/          zod schemas + shared TS types (steps, tasks, personas, runs…)
    runner/          JSON steps → Playwright; built-in checks; no AI code here
    content/         snapshot extraction, asset fingerprinting, diffing
    agents/          (Phase 5) Agent SDK wrappers, prompts, model-provider config
    providers/       InboxProvider, SecretsProvider, ModelProvider interfaces + impls
  worker/            claims queued runs, executes, streams step events
  supabase/          migrations, seed.sql, config
  docs/              BRIEF.md, DECISIONS.md, STATUS.md, SITE-CLEANUP-CONTRACT.md
  docker-compose.yml Mailpit (+ anything else not covered by supabase start)
```

**Hard rule:** `packages/runner` never imports anything AI-related. Tests without AI must run with no AI dependencies installed.

---

## 5. Data model (starting point; refine it and record changes in DECISIONS.md)

Every user-owned object has `owner_id`, `visibility` (`private` | `team`), `created_at`, `updated_at`, and **`version`** (an integer that increments on each edit, with the old version kept in a `*_versions` table or a JSON history). Enforce access with **row-level security (RLS)**: users see their own objects plus `team` ones.

- **sites**: name, slug, notes, `repo_url` (optional), `test_email_domain`, ignore rules for content diffs, analytics/bot-bypass header config.
- **environments**: site_id, name (`local` | `preview` | `prod` | custom), base_url, `allowed_effects[]`, Stripe mode flag, cleanup endpoint config.
- **personas**: name, description, goals, behavior notes (used by AI), viewport/device, locale, timezone, network throttling, color scheme, reduced motion, optional `credential_id`.
- **credentials**: site_id + environment_id scope, label, username/email (not secret), **secret reference** (Vault id) for password and optional TOTP seed, `allowed_user_ids` / role for **use** (separate from **view**). The UI can never read secret values back.
- **tasks**: name, description, `kind` (`steps` | `script` | `check` | `ai_goal`), `params_schema` (JSON Schema of the parameters it takes), `body` (shape depends on kind), `effects[]`, tags. For `ai_goal`, optionally `compiled_script_id`.
- **scenarios**: name, ordered list of `{task_id, task_version, param_bindings}`, default persona, settings (retries, AI triage on/off, screenshot policy).
- **runs**: scenario_id (or a one-off task), site, environment, persona, `status` (`queued` | `claimed` | `running` | `passed` | `failed` | `error` | `cancelled`), `snapshot` (JSON of exactly what ran, **secrets stripped**), started/finished, worker_id, `ai_cost_usd`, `triggered_by`, `schedule_id`.
- **run_steps**: run_id, index, task ref, action, target, redacted value, status, duration, error, screenshot path, console errors, network failures. Insert rows as steps execute; the UI subscribes through Realtime.
- **run_artifacts**: run_id, type (`trace` | `video` | `har` | `lighthouse` | `axe` | `visual_diff`), storage path, size, `retain_until`.
- **schedules** (Phase 6): cron, scenario, environment, persona, notify target.
- **audit_log**: actor, action, object, run_id. Record **every credential use** and every production-effect override.
- **Content snapshots** (Phase 3):
  - **pages**: site_id, environment_id, url, first_seen, last_seen, status.
  - **page_snapshots**: page_id, run_id, `text_by_section` (JSON), `meta` (title, description, OG tags, canonical, robots, structured data), `headings` (JSON outline), `links` (JSON), `content_hash`.
  - **assets**: `sha256` primary key, mime type, bytes, width, height, storage_path. **Each file is stored once, under its hash.**
  - **page_snapshot_assets**: snapshot_id, asset_sha256, url, alt text, position/context.

---

## 6. Side effects and safety on real sites (build these in, don't bolt them on)

We own every site under test. They're still live, so testing must not pollute data, analytics, inboxes or money.

1. **Effect tags and production safety**
   - Each task declares `effects`: `read_only`, `creates_data`, `sends_messages`, `spends_money`, `destructive`.
   - Each environment declares `allowed_effects`. **prod defaults to `read_only` only.**
   - A run whose effects exceed what's allowed is blocked before it starts, with a clear message. Overrides need an explicit per-run confirmation and are written to `audit_log`.
2. **Test markers on everything the tool creates**
   - Emails: `qa+{run_id}@{site.test_email_domain}` (plus-addressing on a catch-all test domain).
   - Name fields and free-text fields: include a `QA-{run_id}` marker where the form allows it.
   - Document the full convention in `docs/SITE-CLEANUP-CONTRACT.md`.
3. **Cleanup contract**
   - Each site exposes a cleanup hook: an HTTPS endpoint or a Supabase function such as `qa_cleanup(run_id text)`. It deletes **only** rows carrying the test markers.
   - The tool calls it after each run that has `creates_data`. Its key is stored as a credential.
   - The tool **never** gets broad write access to site databases.
   - Write the contract doc and a reference implementation for a Supabase-backed site.
4. **Email, text-message and 2FA flows**
   - `InboxProvider` interface with `waitForMessage({to, subjectMatch, timeoutMs})` and `extractLink` / `extractCode`.
   - Local: Mailpit. Later: the catch-all test domain.
   - TOTP: generate codes from a Vault-stored seed with `otplib`.
5. **Payments:** Stripe **test mode only**. Test card numbers are parameters. Any task with `spends_money` must assert that the environment is in Stripe test mode, or abort.
6. **Analytics:** every request carries `X-Robinson-Run: {run_id}`, and the user agent gets `Robinson/1.0` appended, so analytics can filter test traffic out. Document the filter setup for each analytics tool we use.
7. **Bot protection:** a per-environment bypass header (for example a Vercel protection-bypass token, or a firewall rule that allows a header), stored as a credential. Use CAPTCHA test keys on the sites.
8. **Secrets**
   - Store them in Supabase Vault. Only the worker (service role) can resolve them, through a `security definer` function. The UI and normal users cannot.
   - Steps reference them as `{{credential.password}}` and `{{credential.totp}}`. The worker resolves them **at the moment of typing**.
   - **Redaction:** secret values never appear in `run_steps`, logs, snapshots or errors.
   - **Playwright traces record the values used in fill actions.** So for steps that use secrets, either pause tracing around them or post-process the trace to redact them. Test this explicitly.
   - Secrets are never passed to any model prompt or tool result.
9. **Retention:** traces, videos and screenshots of passing runs expire after 30 days by default; failed runs keep them longer (configurable). Content assets are deduplicated by hash and kept.
10. **Concurrency:** cap the number of browser contexts per worker (configurable, default 4). Don't run two runs that both `create_data` on the same site and environment at the same time unless the scenario allows it.

---

## 7. Task kinds

### 7.1 `steps`: built in the UI, no AI
A JSON array, validated by zod:

```json
[
  { "action": "goto", "url": "{{env.base_url}}/donate" },
  { "action": "fill", "target": "label:Email", "value": "{{persona.email}}" },
  { "action": "fill", "target": "label:Password", "value": "{{credential.password}}", "secret": true },
  { "action": "click", "target": "role:button[name='Donate']" },
  { "action": "assert", "target": "text:Thank you", "state": "visible", "timeoutMs": 10000 }
]
```

- **Actions to start with:** `goto`, `click`, `fill`, `select`, `check`, `press`, `hover`, `upload`, `wait_for`, `assert` (visible, hidden, text, url, count, attribute), `screenshot`, `inbox_wait` (+ extract link/code into a variable), `totp`, `set_var`, `call_task` (nested reusable task with params).
- **Targets:** prefer `role:`, `label:`, `text:`, `placeholder:`, `testid:`. Allow `css:` only as an escape hatch, and warn in the UI when it's used.
- **Templating:** `{{env.*}}`, `{{site.*}}`, `{{persona.*}}`, `{{credential.*}}`, `{{params.*}}`, `{{vars.*}}`, `{{run.id}}`, `{{test_email}}`. Resolve them at run time and validate against `params_schema`.

### 7.2 `script`: Playwright code
A TypeScript function body or module with a fixed signature, `(ctx: { page, params, persona, env, vars, inbox, totp, log }) => Promise<void>`. It can be recorded with Playwright codegen or written by hand. Run it in the worker with the same templating and redaction.

### 7.3 `check`: built-in checks, each with settings
- `links`: crawl depth, include external links, ignore patterns
- `axe`: severity level that counts as a failure, rules to ignore
- `lighthouse`: minimum scores for each category
- `visual`: baseline per page and viewport, allowed difference (%), masked regions
- `content_snapshot`: see section 8
- `uptime`, `http` (status, headers, JSON shape), `ssl_expiry`

### 7.4 `ai_goal` (Phase 5)
A natural-language goal plus a persona, for example "As this persona, donate $25 and confirm the receipt email arrives." It runs through the Agent SDK + Playwright MCP. **On success, it is compiled into a `script` task** (`compiled_script_id`). Later runs use the compiled script. If the script fails, the healer tries to fix it, and if that fails, the goal is run with AI again and the result recompiled.

---

## 8. Content snapshots and change reports

- Built-in check `content_snapshot`, with its own schedule (for example a nightly crawl), separate from the functional tests.
- For each page, capture the main visible text by heading section (strip scripts, nav and footer boilerplate where configured), the metadata, the heading outline, links, and an **asset list** (images, video, PDFs, fonts: URL, sha256, bytes, dimensions, alt text). The screenshot is already captured by the visual check.
- **Assets are stored only when new**, keyed by sha256.
- **The diff against the previous snapshot** reports:
  - text changes (word-level, by section)
  - assets added, removed or replaced (same URL, new hash)
  - metadata/SEO changes (flag an empty title or description, or a canonical URL change)
  - links added or removed, and newly broken links
  - pages that are new or gone
- **Noise control:** per-site ignore rules (CSS selectors and regex), plus an "ignore this region" action in the diff UI that saves a rule. Without these rules the reports are useless; treat them as core to this feature.
- **UI:** a "Changes since last run" report, and a per-page history timeline.
- **Optional AI (Phase 5):** a plain-language summary (cheap model). If a repo is linked, match each change to a commit or mark it "no matching commit (CMS/external change)". Also flag typos, placeholder text and missing alt text.

---

## 9. Build order (stop for review at the end of each phase)

### Phase 0: Scaffold and local environment
- Initialize git in `~/projects/robinson` (this brief is already at `docs/BRIEF.md`).
- Docker on this Mac appears to be provided by **Colima**. Confirm `docker ps` works (run `colima start` if not) before `supabase start`.
- pnpm monorepo, TypeScript strict, lint and format, Vitest.
- `supabase init` / `supabase start`; `docker-compose.yml` with Mailpit.
- `apps/fixture-site` with: a home page, a contact form, a login (with an optional TOTP step), a signup that sends a verification email to Mailpit, a fake checkout, dynamic content (date, rotating testimonial) and a few images and PDFs.
- **Done when:** one command (`pnpm dev`) starts everything, and `docs/STATUS.md` explains it.

### Phase 1: Step runner, worker and live runs (no AI)
- `packages/schema` with the step schema; `packages/runner` executes steps against Playwright with templating.
- Migrations for `sites`, `environments`, `tasks` (steps kind only), `runs`, `run_steps`, `run_artifacts`.
- Worker: claims runs atomically (an RPC using `FOR UPDATE SKIP LOCKED`), executes them, inserts `run_steps` live, uploads screenshots and traces to Storage, sets the final status. Handles cancellation and crashes (stale `claimed` runs get requeued).
- UI: list sites and tasks, a JSON-backed step editor (a simple list form is fine), a "Run" button, and a live run view with steps appearing in real time, screenshots, errors and a trace download.
- Seed: the fixture site, plus 3 tasks (home loads, contact form submits, nav links work).
- **Done when:** I click Run in the UI, watch steps stream live, and can open the trace for a failed step.

### Phase 2: Personas, credentials, parameters, safety
- Personas (device, viewport, locale and so on, applied to the browser context); credentials in Vault with placeholder resolution and **redaction, including in traces**; `params_schema` + bindings; `call_task` for nesting.
- Effect tags and production blocking with audited override; test markers; `InboxProvider` (Mailpit); TOTP; the analytics header and user agent; the bypass header.
- Cleanup contract doc, reference implementation and the post-run cleanup call. Exercise all of it against the fixture site.
- Auth + RLS for private vs team visibility, and versioning of edited objects; runs store a snapshot of what they ran.
- **Done when:** a scenario logs in as a persona with a password and TOTP, signs up through the email link, gets cleaned up afterward, contains no secret anywhere in the database, logs or trace, and is blocked on an environment marked prod.

### Phase 3: Built-in checks and content snapshots
- `links`, `axe`, `lighthouse`, `visual` (baselines and masks), `uptime`, `http`, `ssl_expiry`.
- `content_snapshot` with deduplicated assets, the diff engine, ignore rules, the "Changes since last run" report and the page history view.
- **Done when:** changing text, swapping an image and blanking a meta description on the fixture site all appear correctly in the change report, and the rotating testimonial is ignored.

### Phase 4: Scenarios, reuse and export
- Scenario editor: reorderable list of tasks with parameter binding (dnd-kit reordering); copy and share; re-run and "run with different persona/environment".
- Export a scenario as a standalone Playwright `.spec.ts` (with a README on running it outside the tool).
- Flaky-test handling: one automatic retry, quarantine after N flip-flops, a flakiness indicator.
- **Done when:** a scenario built only from reusable parameterized tasks runs across 3 personas, and its exported spec passes when run on its own with `npx playwright test`.

### Phase 5: AI layer (everything optional and switched on per feature)
- `ModelProvider` config: models chosen per agent (cheap model for triage and summaries, mid-tier for generating and healing, top-tier for planning and exploration); `ANTHROPIC_BASE_URL` support for Ollama. Track and store cost per run.
- AI help in the editors: "describe it → draft persona, task or scenario", and fill in parameters.
- `ai_goal` tasks through the Agent SDK + Playwright MCP, **compiled into scripts on success**.
- Explorer agent (persona-driven "try to break it") that outputs findings plus suggested tasks to save.
- Healer: suggests target fixes for **review**. It must **never** change what an assertion checks.
- Triage: classifies each failure as real bug, flaky test, site change or environment problem, with a short explanation.
- Content-change summaries.
- **Done when:** an AI goal against the fixture site succeeds once, becomes a script, and the next run shows `$0.00` AI cost.

### Phase 6: Scheduling, notifications, repo linking, always-on worker
- Schedules (cron), Slack notifications with links to runs, a daily digest option.
- Read-only repo linking: the agent reads routes and forms for better generation; failures and content changes link to recent commits; optional "open GitHub issue".
- Package the worker to run as a `launchd` service on a Mac mini against the cloud Supabase project; a setup doc for creating that cloud project (`robinson`) from the migrations.

---

## 10. Things to avoid

- **Don't** use AI in any path a non-AI task takes. No "just a quick model call" in the runner.
- **Don't** let secrets reach prompts, logs, `run_steps`, run snapshots, error messages, screenshots of visible text fields, or unredacted traces.
- **Don't** give the tool broad write access to any site's database. Cleanup goes only through each site's own cleanup hook.
- **Don't** allow anything except read-only tasks on prod without an explicit, audited override.
- **Don't** let the healer edit assertions, or auto-merge or auto-apply its changes.
- **Don't** depend on CSS selectors by default. Prefer roles and labels.
- **Don't** build the drag/drop canvas before the list-based editor is in real use.
- **Don't** add GitHub Actions or Vercel build-pipeline integration. This is a standalone tool; preview URLs are just another environment.
- **Don't** reach into other Caruso Supabase projects for storage. This tool gets its own project.
- **Don't** point anything at real sites until Phase 2 safety is complete. Use the fixture site until then.
- **Don't** add microservices, queues like Redis or Kafka, or Kubernetes. Postgres is the queue.
- **Don't** generalize early (plugin systems, an abstract "step engine framework"). Build the concrete thing.
- **Don't** let the content diff ship without ignore rules.

---

## 11. Conventions

- zod schemas in `packages/schema` are the single source of truth; derive TS types from them, and generate DB types with `supabase gen types`.
- Every migration is additive and reversible where practical; `seed.sql` keeps the local environment useful.
- Each package has unit tests. The runner gets integration tests against the fixture site.
- Errors shown to users are plain and actionable; detailed errors go to logs (redacted).
- Explain any non-obvious design in a short comment or in `docs/DECISIONS.md`. No essays in code.

---

## 12. Open questions (ask me these first)

1. ~~Location~~ **Answered:** the repo is `~/projects/robinson`, and the tool is named **Robinson**. Use `@robinson/*` as the package scope.
2. **First real site** to connect after Phase 2, plus its stack (Next.js on Vercel? Supabase-backed?) and repo URL.
3. **Login for the tool:** reuse our existing **Founder Hub Auth** Supabase project as the identity provider, or use Supabase Auth with Google sign-in restricted to our company domain?
4. **Test email domain:** which domain to use for the catch-all test inbox in production (for example `qa.carusoventures.com`)?
5. **Analytics:** which analytics tools need test-traffic filtering (Vercel Analytics, GA4, other)?
6. **Notifications:** which Slack channel for run alerts (Phase 6)?

Until these are answered, use sensible defaults that are easy to swap, and note each assumption in `docs/DECISIONS.md`.
