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

- Roster: `data/brown-dust-2/costumes.json` (194 costumes, 88 characters), `loadRoster`, `identity` and `assignObjects` in
  the core, object rules in the Brown Dust 2 pack.
- teamdex is now private, for Master's own use. Game pictures stay in a folder beside the repo (see CLAUDE.md, rule 9).

## Done

- 2026-12-22 — Foundations: tooling, CI, licenses, CLAUDE.md, this file, docs/HOW_IT_WORKS.md, and a test that fails
  when two paths differ only by letter case.

- 2026-12-22 — Game pack core and the Brown Dust 2 pack, 27 tests.
- 2026-12-22 — Full Brown Dust 2 roster with looks made from names, 15 tests. The look itself was agreed in the 3D
  preview (`Claude outputs/preview-3d`).
- 2026-12-22 — Every costume has its game id (`gameId`), matched to the picture folder's file names. The first four
  digits belong to one character (Celia has two such groups). Costume numbers from 90 up in the picture folder are skins, which the roster leaves out.
- 2026-12-22 — Skills, SP and elements for the eight costumes checked so far (`kits.json`), and the rules that read a
  portrait's file name and make a stand-in for one the data does not know yet. 12 tests.

- 2026-12-22 — teamdex runs only on Master's PC: no hosted site, database or sign-in. The local server and the save file
  (`apps/web/server`), 13 tests.
- 2026-12-22 — Team rules for the app (`team-rules.ts`, `state.ts`, `units.ts`): placing, swapping, action order, holding,
  turn 1 SP, undo, several teams, search, and fitting an old save to new data. 24 tests.

- 2026-12-22 — The team builder (`apps/web`): the 3D board, the screen, saving, and `Start teamdex.cmd`. Compared with the
  preview, a piece keeps one card for life and its portrait is painted onto that card, so it can never show another
  picture. Left out on purpose: your own pictures per unit, trying a release by name (new portraits show up by
  themselves), and the drawn voxel objects (initials show when a portrait is missing).

- 2026-12-23 — Coding setup: `npm run setup`, `npm run dev` with live reload on port 5179 and its own save file
  (`teamdex-save.dev.json`, copied once from the real one), and VS Code settings, tasks and F5 buttons.
- Master chose on 2026-12-23: teamdex will go online, only for him, behind a sign-in. The online version shows our own
  drawings; game portraits stay on his PC. Nothing is hosted yet. CLAUDE.md rule 6 applies: plan it first.
- 2026-12-23 — The full site: Characters, character pages, Costumes, Gear and Teams, in a plain look. Elements for all 88
  characters, SP and cooldown for 162 costumes. The save file is now version 2 and reads version 1. The 3D board, the voxel
  looks and three.js are gone; they are in git history before this commit.

## Checking the pages

`npm run check` cannot see pixels. After changing a page: `npm run build && npm start`, then `npm run check:site` in another
terminal. It clicks, drags and types through everything in Chrome, at four sizes and in both themes, without touching the
real save file. `Start teamdex.cmd` runs the build that is there, so build last.

`check:site` once wrote its own team into the real save file: the save an app sends while its page closes got past the
test's guard. It now silences that save and fails if the real file changed.

## Known gaps

- Skill texts: 8 of 194 costumes (`kits.json`). The page links to the wiki for the rest.
- Exclusive gear pictures: 57 of 88 characters. The other files have names that give no id.
- SP is not known for the three newest Santa costumes and the 3 and 4 star ones.
- Open question to Master: does SP a skill gives back count in the same turn? The turn 1 check ignores it.

## Next

- Skill texts for the costumes Master uses.
- The online version, only for him: plan it first (CLAUDE.md, rule 6).
