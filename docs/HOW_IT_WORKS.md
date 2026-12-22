# How teamdex works

teamdex runs on one PC, for one person. It has three kinds of data, and the design follows from keeping them apart.

1. **Game data** (units, costumes, skills, buffs) is in `data/<game>/`, checked by hand and committed.
2. **Player data** (teams, owned units, theme) is one file, `teamdex-save.json`, beside the repo. The version before the
   last save is kept as `teamdex-save.json.bak`.
3. **Game pictures** are read from `Brown-Dust-2-Asset`, also beside the repo. They are never copied or committed.

## Repository layout

| Path            | What lives there                                                                |
| --------------- | ------------------------------------------------------------------------------- |
| `packages/core` | The game-agnostic core: the game pack contract, team validation, buff coverage. |
| `games/<game>`  | One game pack per game: its rules, content modes and buff categories.           |
| `data/<game>`   | Checked game data (CC BY-SA, see `data/LICENSE.md`).                            |
| `apps/web`      | The app: the page (`src`) and the local server that runs it (`server`).         |
| `tests/repo`    | Repository-wide checks, such as file names that clash on Mac and Windows.       |
| `docs`          | This file and the handoff notes.                                                |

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
  potential); and the picture number of their exclusive gear. Damage type is missing for most 3 and 4 star characters.
- `kits.json`: what a skill does and which buffs it gives, typed in by hand. Only a few costumes so far.

Pictures come in four sets (`games/brown-dust-2/src/pictures.ts`): portraits, outfits, gear and elements, found by the id in
their file name.

## The pages

`apps/web/src/pages`: Characters (the first page), one character, Costumes, Gear and Teams. Filters live in the address, so
Back and bookmarks keep them. The save file holds owned costumes with their level, notes, gear per character and teams;
`save.ts` also reads the older kind.

## The local server

`apps/web/server` serves the built page, the portraits and the save file on http://localhost:5178, to this PC only.

- It listens on 127.0.0.1 and refuses any other host name, so neither the network nor another website can reach it.
- Every answer carries a strict Content Security Policy: only its own files run.
- A save must come from the page itself, is checked against `apps/web/src/save.ts`, and is written in one step.
- The picture folders are read again on every page load. A portrait the data file does not know becomes a stand-in unit
  (`unitForNewPortrait` in the pack), so a `git pull` in the picture folder is enough to use a new costume.

`npm run build` bundles the server into one file, so running teamdex needs Node and nothing else.

## Not built yet

Skill texts for most costumes, and the scraper that would fill them in. It stays off until the Brown Dust 2 wiki's admins have been asked,
because its robots.txt disallows the API path.
