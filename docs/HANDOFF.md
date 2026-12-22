# Handoff

## How to work with Master

See CLAUDE.md. In short: call him Master, refer to yourself as Alipin, no AI attribution in commits, he pushes,
every commit updates this file, small jobs, preview UI before building.

## State of main

- Repo foundations: npm workspaces, TypeScript 6.0.3, ESLint 10 with type-checked rules and a localStorage ban,
  Prettier, Vitest, CI on push and pull request, MIT license, data license, fan-project notice.

## Done

- 2026-12-22 — Foundations: tooling, CI, licenses, CLAUDE.md, this file, docs/HOW_IT_WORKS.md, and a test that fails
  when two paths differ only by letter case.

## Next

- Game pack core and the Brown Dust 2 pack (team validation, buff coverage).
- Design canvas preview of the first screens before any UI is built.
- First-milestone spike: Workers CPU per request, row-level security through Hyperdrive with caching off, PGlite tests
  as a non-superuser role.
