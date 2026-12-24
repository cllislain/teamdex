# How teamdex works

teamdex has two editions from the same code: one for a PC, with a small server, and one for the web, without any. It has three kinds of data, and the design follows from keeping them apart.

1. **Game data** (units, costumes, skills, buffs) is in `data/<game>/`, checked by hand and committed.
2. **Player data** (teams, owned units, theme) is one file, `teamdex-save.json`, beside the repo. The version before the
   last save is kept as `teamdex-save.json.bak`. On the web it is one record in the visitor's own browser.
3. **Game pictures** are read from `Brown-Dust-2-Asset`, also beside the repo. They are never copied or committed. The web edition
   shows our own drawings instead.

## Repository layout

| Path            | What lives there                                                                    |
| --------------- | ----------------------------------------------------------------------------------- |
| `packages/core` | The game-agnostic core: the game pack contract, team validation, buff coverage.     |
| `games/<game>`  | One game pack per game: its rules, content modes and buff categories.               |
| `data/<game>`   | Checked game data (CC BY-SA, see `data/LICENSE.md`).                                |
| `apps/web`      | The app: the page (`src`), the PC's server (`server`), the web's drawings (`site`). |
| `tests/repo`    | Repository-wide checks, such as file names that clash on Mac and Windows.           |
| `docs`          | This file, how to put it online, release notes and the handoff notes.               |

## Game packs

A pack describes a game with data plus small named check functions. The core reads it through `defineGamePack`
in `packages/core`, which validates the pack with zod, so a malformed pack fails at load time instead of at runtime.

- **Modes:** each content mode has its own team size and battlefield (Brown Dust 2: 5 units on a 3x4 grid for most
  content, 7 on a 5x5 grid in Guild Raid).
- **Groups:** a unit belongs to a group (a costume belongs to a character). A pack can forbid two units of the same
  group on one team.
- **Checks:** game-specific conditions return issues with a severity, so the core never knows game rules.

## Brown Dust 2 data

- `costumes.json`: who exists, with the game's own id for every costume. `loadRoster` checks it.
- `attributes.json`: element, damage type and role per character; SP and cooldown per costume level (+0 to +5, then full
  potential); and the picture number of their exclusive gear.
- `skills.json`: what a skill does, one short line per effect, plus the same as numbers (attack, damage over time, buffs).
  `{30|75}` in a line is the value at +0 and +5; six values are one per level. `known` says how much of that is certain.
- `lineups.json`: 100 PvE teams from BD2 Guide, with the levels it lists.

`games/brown-dust-2/src/battle.ts` plays a team's turns with those numbers and the game's damage formula. It is pure, so the
Battle app, the Damage app and the terminal share it.

Pictures come in sets (`games/brown-dust-2/src/pictures.ts`): portraits, outfits, gear, elements, buff signs and places, found
by the id in their file name.

## The list of owned costumes

`teamdex-owned`, version 1: `{ "format", "version", "costumes": [{ "character", "costume", "level" }], "unsure": [text] }`. The level is
0 to 5, or null when it was not readable. Anything else in the file is ignored, and a bare list of costumes works too.

`teamdex-stats`, version 1, works the same way for the characters' own numbers: `{ "format", "version", "characters": [{ "character", "hp",
"atk", "matk", "critRate", "critDamage", "propertyDamage" }], "unsure": [text] }`. A number nobody could read is null and changes nothing.
Both go through `ui/AskAI.tsx`, and share how text around the JSON and misread names are handled (`answers.ts`).

## Making teams

`team-maker.ts` searches with the battle itself as the judge. It starts from each possible attacker, keeps adding whoever helps most while
following several teams at once, and gives the best ones their best action order. It is a generator: `slowly.ts` runs it in turns of
10 ms, so nothing freezes. `helps.ts` asks the same battle what one upgrade, or one costume he does not have, would change.

## The console

| Path in `apps/web/src` | What it does                                                                |
| ---------------------- | --------------------------------------------------------------------------- |
| `App.tsx`              | The console: windows, app keys, messages, power, keyboard, the address bar. |
| `desk/apps.tsx`        | The list of apps. A new app is one entry here and one file in `apps/`.      |
| `desk/Home.tsx`        | The home screen: the shelf of teams, and the 3D scene it steers.            |
| `desk/windows.ts`      | Every rule about windows, without a screen, so it is easy to test.          |
| `scene/`               | three.js: home, battle, gallery, and the cartridge and backdrop they share. |
| `apps/`                | One file per app. They get everything from `useTeamdex()`.                  |
| `state.ts`, `save.ts`  | What can change, and the save file. `save.ts` also reads the older kinds.   |

Every window has an address, such as `/characters/tyr?costume=tyr-starlight-guardian`. Filters are part of it. The browser shows
the address of the window on top, so links, reload and Back work. The open windows are part of the save file.

Home's 3D has one unit per pixel: `scene/home.ts` asks the page where the shelf, the stage and the slot are, and eases the
cartridges there. So the layout is plain CSS at every size. `scene/places.ts` lists the places a team can live in, with their
weather, water and time of day; a team without one gets a place that suits its last attacker.

Colours come from `styles.css` alone. 3D reads them from there too.

## The local server

`apps/web/server` serves the built page, the portraits and the save file on http://localhost:5178, to this PC only.

- It listens on 127.0.0.1 and refuses any other host name, so neither the network nor another website can reach it.
- Every answer carries a strict Content Security Policy: only its own files run.
- Other sites, and other programs with a page on this PC, may link to teamdex but get no data, pictures or scripts from it.
- The first save of a day keeps the one before it in `teamdex-backups`, for 60 days.
- A save must come from the page itself, is checked against `apps/web/src/save.ts`, and is written in one step.
- The picture folders are read again on every page load. A portrait the data file does not know becomes a stand-in unit
  (`unitForNewPortrait` in the pack), so a `git pull` in the picture folder is enough to use a new costume.
- Settings can ask for that pull (`server/get-pictures.ts`), and only the page itself can. It takes nothing from the page, uses no shell, runs
  no hooks, and only accepts a folder that was cloned from GitHub over https. Git refuses when the folder was changed by hand.

`npm run build` bundles the server into one file, so running teamdex needs Node and nothing else.

## The web edition

`vite build --mode web` makes a folder of plain files for GitHub Pages. `src/edition.ts` is the only place that knows which edition runs;
it also adds the `/teamdex` that every address starts with there.

- `src/api.ts` asks the server on the PC, and `src/browser-store.ts` (IndexedDB) on the web. Both check a save with the same schema and
  keep how each day began: 60 days on the PC, 14 on the web.
- `site/` draws the pictures while building: 32 places, the elements and the buff signs. A test fails when the app asks for one nobody
  has drawn. Portraits are letters on the colour of the element.
- GitHub sends no headers of ours, so the page carries its Content Security Policy itself. It forbids every connection, which is also the proof
  that nothing leaves the browser. Pages cannot forbid other sites to put it in a frame; there is no sign-in or payment to steal there.
- `404.html` is the same page, so every address works when somebody opens it directly.

## Not built yet

The scraper. It stays off until the Brown Dust 2 wiki's admins have been asked, because its robots.txt disallows the API path.
