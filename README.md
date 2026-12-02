# Robinson

Caruso Ventures' internal website testing tool. Point it at a site we own and run reusable tests built from personas, credentials, tasks and scenarios: plain checks first, AI optional.

- **Brief and build order:** [docs/BRIEF.md](docs/BRIEF.md)
- **How to run it and what works:** [docs/STATUS.md](docs/STATUS.md)
- **Why things are the way they are:** [docs/DECISIONS.md](docs/DECISIONS.md)

```sh
pnpm install
pnpm dev     # Mailpit + Supabase + web UI (:3100) + fixture site (:4100)
```
