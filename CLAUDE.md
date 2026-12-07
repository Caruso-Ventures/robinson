# Robinson: notes for coding agents

Read these before changing anything:

1. `docs/BRIEF.md`: goals, principles, safety rules and the phase plan. It's the source of truth.
2. `docs/STATUS.md`: what's built, what's verified, and the next steps.
3. `docs/DECISIONS.md`: decisions already made. Don't re-open them without a reason.

Working rules:

- Work one phase at a time (BRIEF §9) on a `phase-N/<name>` branch. Stop at the end of a phase for human review.
- When the brief leaves a real design choice open, present 2–3 options with a recommendation and wait.
- Update `docs/STATUS.md` and `docs/DECISIONS.md` as you go, not at the end.
- Before committing, run `pnpm typecheck && pnpm lint && pnpm test`.
- Never point Robinson at a real site before Phase 2 safety is complete. Use `apps/fixture-site`.
- `packages/runner` must never import AI code. Secrets must never reach prompts, logs, run rows, snapshots or traces.
- The repo is public: never commit secrets, real credentials or real sites' internals.
- `apps/web` uses Next.js 16 with Cache Components. Read `apps/web/AGENTS.md` and the docs in `node_modules/next/dist/docs/` before writing Next code; APIs differ from older versions.
