## Repository layout

A pnpm and Turborepo monorepo. The public Next.js site is in `apps/web`. Before writing code there, read `apps/web/AGENTS.md`.

The API in `apps/api` is a modular monolith. Follow `docs/adr/0004-modular-monolith-api.md` when adding to it.

## Agent skills

### Issue tracker

Issues and specs live in GitHub Issues on `NAK110/my_porfoliov2`. External PRs are not a triage surface. See `docs/agents/issue-tracker.md`.

### Triage labels

The five default labels: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `GLOSSARY.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.
