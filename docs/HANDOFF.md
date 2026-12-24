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
- teamdex is for Master's own use on his PC, and since 2026-12-24 also for the web (see Done). Game pictures stay in a folder beside the repo (see CLAUDE.md, rule 9).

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

- 2026-12-23 — The desktop. Master did not like the plain look and asked for "gamery vibes… like it's inside a computer… like
  using a computer inside a browser", with three.js, everything in it, and no questions in between. 20 apps in windows, a
  three.js motherboard as the desktop, a battle simulator, a damage calculator, 100 meta teams, and skill data for 193 of 194
  costumes. The save file is version 3 and reads 1 and 2; opening an older one also adds two Valze teams, the ones he plays most.
  `three`, `@types/three` and `@fontsource/chakra-petch` are new, so `npm run setup` is needed once before `npm run dev`.

- 2026-12-23 — The console. Master rejected the motherboard, its colours, cut corners and font ("generic"), and asked for something
  creative in the game's own world. He was interviewed; his answers are in CLAUDE.md under Product rules. Teams are 3D cartridges on
  a shelf, the open one sits in the console's slot, and each team lives in one of 24 painted places from the game (`team.place`,
  chosen in Teams). Ownership is gone from the screen; `owned` and `potentials` are still kept in the save. `desk.labels` replaces the
  old light and dark builds (missing means paper). Both new fields are optional, so the save stays version 3. The Collection app is
  gone: 19 apps. Fonts are Reddit Sans and Dela Gothic One, so `npm run setup` is needed once before `npm run dev`. Two more picture
  folders are read: `ui/icon/bufficon` and `ui/idcard/bg/background` (about 100 MB).

- 2026-12-23 — Home and Teams, after Master's review of the console ("i like how it look now"). His one complaint was the empty box
  on the shelf, so the shelf now leaves out the open team. The back of a cartridge (`printBack` in `scene/cartridge.ts`) is only
  painted when somebody turns it over; `Formation` in `Home.tsx` says the same to screen readers and stands in without 3D.

- 2026-12-23 — Window style, a commit of its own so it can be taken back alone: "a mix of apple's style and frutiger", read as Frutiger
  Aero. Styles, `Window.tsx`, and one optional save field, `desk.glass` (missing means on). Blur costs graphics power, so the 3D
  behind a window runs at 30 pictures a second.

- 2026-12-23 — My costumes, his idea: an AI reads his screenshots and answers in JSON. `owned.ts` writes the instructions and reads the
  answer (text around it, code blocks, misread names, several files); a guessed name never counts until he picks a level.
  `ui/sheets.ts` draws portraits with names for lists that show no text; he downloads and sends those himself. The game's exact menu for
  this list is not known here, so the steps say what must be on the screen instead.

- 2026-12-23 — Levels, speed and security. Master imported his roster with an AI: 152 costumes, so My costumes works on real
  screenshots. Units now carry `level`, `open` and `mine` (`withLevels`). Potentials are not on the screenshots, so listed costumes
  count without them until he ticks them on the character page.
  - Speed: ETags for every file; hidden windows are in React's `Activity`, so their effects (3D, timers) stop; the window on top gets
    fresh data at once and the rest a moment later; `onlyWindowsMoved` keeps window moves from redrawing apps; `Keep` limits how many
    pictures 3D holds; 30 pictures a second when only weather moves. Measured before and after with a real browser.
  - Security: requests from other sites and other local ports are refused by `Sec-Fetch-Site`, except for opening a page; only real
    files in the picture folder are served; files are closed when a browser goes away; addresses are cut to what a save can hold;
    imports and backups have a size limit; the save is flushed to disk before it replaces the old one; trusted types, COOP and
    Permissions-Policy headers. zod's no-eval switch moved to the core, which loads first.

- 2026-12-23 — Quality of life, after going through every app with his save. New pieces: `desk/Menu.tsx` and `desk/menus.ts` (mark
  anything with `data-costume`, `data-team` or `data-key` and it has a menu), `best-order.ts`, `server/backups.ts` (folder
  `teamdex-backups` beside the save), `state.past` holds any part of the save (`set` with `say` can be undone). New optional
  save fields: `desk.spots`, `desk.pins`. `open` from the context waits a moment, so what was only just made can be opened.

- 2026-12-23 — Grids, after "for things like this, they should also have grid view". Rule: a long list never shows one thing at a time
  only, and never stops early without a way on. `ui/View.tsx` keeps Grid or Details per app in `desk.views`; in the gallery a card
  in the address means up close. He asked whether the asset repo updates the app: it does for pictures after a `git pull`; names,
  skills and SP are in `data/` and only change by hand.

- 2026-12-24 — Booklets, after "there are things that doesn't have to be like when clicked, should open another window". `desk/Booklet.tsx`:
  `open` from the context shows addresses about one thing (`isPage`: a character, a note) beside the window on top, or at home. A link
  from outside, and "Open in a window", still make a window. `Window.tsx` steps aside for it, or puts it on top when there is no room.

- 2026-12-24 — Node 22 or newer: Master has 26.15.1, and setup refused it. Setup, all tests, the dev server and the browser check were run on
  26.15.1 as well as 22. CI stays on 22 (`.nvmrc`), the oldest that has to work.

- 2026-12-24 — Team maker, and what goes with it. Master went to sleep with "just do your thing and impress me", so this is his Alipin's own
  choice, from the plan he was told: `team-maker.ts`, `helps.ts`, `own-stats.ts`, `server/get-pictures.ts`, `team-label.ts` (the cartridge's
  text, shared by home and the picture), `news.ts`. 21 apps. New optional save field: `desk.seen`. `powerAt` in the pack replaces "count the +5
  number at every level", which made +0 copies look far too good; its 60% to 100% comes from the skills where both ends are known.
  The button for new pictures was tested with throwaway repositories only, never on his real folder or against GitHub.

- 2026-12-24 — Team maker compares with every team of his that is not bigger, whatever board it is on (his best one is a Guild Raid team of
  five). What would help most says first when another action order alone would add damage: 251% for one of his teams.

- 2026-12-24 — The web edition and its deployment. Master: "just deploy it by github only, we don't need fancy stuff here". Asked whether that meant a
  private repo or a public website, he chose the website, and asked where users' data should live. Answer: in each visitor's browser, so no
  Vercel, Supabase or accounts. New: `src/edition.ts`, `src/browser-store.ts`, `site/`, `checks/pages.js`, `docs/DEPLOY.md`, and the `site` job in
  `ci.yml`, which does nothing until Pages is switched on. Not live yet: he pushes, picks public or Pro, and turns Pages on.
  GameKee, BD2DB and BD2 Guide have not been asked about their numbers; the site is `noindex` until they are.

## Checking the pages

`npm run check` cannot see pixels. After changing a page: `npm run build && npm start`, then `npm run check:site` in another
terminal. It clicks, drags and types through every app in Chrome, at four sizes and with both label colours, without touching the
real save file. `PART=home` (or `desk`, `apps`, `maker`, `sizes`, `touch`, `3d`) runs one part. `Start teamdex.cmd` runs the build that is there, so build last.

`check:site` once wrote its own team into the real save file: the save an app sends while its page closes got past the
test's guard. It now silences that save, also the one for a page that goes out of sight, and fails if the real file changed.

## Known gaps

- Skill numbers: every level for 23 costumes, +0 and +5 for 83, only +5 for 87. The app says which it shows; the battle draws a
  straight line between known ends.
- Dominant Santa Valze: the sources only say she costs 3 to 4 SP. teamdex takes 4, and 3 with potentials. No cooldown is listed.
- Burst and single potentials are not in the data. "Every potential open" only lowers SP.
- The battle is an estimate. Its own notes say what is left out. SP each turn and per basic attack can be changed there.
- Exclusive gear pictures: 57 of 88 characters. The other files have names that give no id.
- Never tested on a real phone, and 3D speed only in a software renderer.

## Next

- Whatever Master finds in his review.
- After the first deploy: open the site on a real phone.
- An idea for later: let a visitor add the game's pictures from a folder of their own, kept in their browser.
