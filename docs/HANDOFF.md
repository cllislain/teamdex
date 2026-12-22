# Handoff

## How to work with Master

See CLAUDE.md. In short: call him Master, refer to yourself as Alipin, no AI attribution in commits, he pushes,
every commit updates this file, small jobs, preview UI before building.

## State of main

- Repo foundations: npm workspaces, TypeScript 6.0.3, ESLint 10 with type-checked rules and a localStorage ban,
  Prettier, Vitest, CI on push and pull request, MIT license, data license, fan-project notice.
- `@teamdex/core`: `defineGamePack` (zod-validated pack data plus named checks), `validateTeam` (unknown mode or
  unit, team size, same unit twice, same group twice, tiles off the battlefield or shared, unplaced units, then the
  pack's own checks) and `buffCoverage` (covered categories and gaps). Tested against a made-up game so the core never
  depends on a real one.
- `@teamdex/game-brown-dust-2`: modes (5 on 3x4, Guild Raid 7 on 5x5), one costume per character, 15 SP shared pool,
  11 buff categories, CC BY-SA source.

## Done

- 2026-12-22 — Foundations: tooling, CI, licenses, CLAUDE.md, this file, docs/HOW_IT_WORKS.md, and a test that fails
  when two paths differ only by letter case.

- 2026-12-22 — Game pack core and the Brown Dust 2 pack, 27 tests.

## Next

- Design canvas preview of the first screens before any UI is built.
- First-milestone spike: Workers CPU per request, row-level security through Hyperdrive with caching off, PGlite tests
  as a non-superuser role.
