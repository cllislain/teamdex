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

## Roster and looks

`data/<game>/costumes.json` lists who exists. `loadRoster` checks it and gives every unit a stable id. Looks need no art:

- `identity(character)` turns a character's name into a colour and a 7x7 emblem, the same on all their costumes.
- `assignObjects` picks the object that stands for a costume from the words in its name, using the pack's rules
  (`games/brown-dust-2/src/objects.ts`). When nothing fits, or the character already uses that object, the costume shows
  its initials.

A new release needs one line in the data file and nothing else.

## The local server

`apps/web/server` serves the built page, the portraits and the save file on http://localhost:5178, to this PC only.

- It listens on 127.0.0.1 and refuses any other host name, so neither the network nor another website can reach it.
- Every answer carries a strict Content Security Policy: only its own files run.
- A save must come from the page itself, is checked against `apps/web/src/save.ts`, and is written in one step.
- The portrait folder is read again on every page load. A portrait the data file does not know becomes a stand-in unit
  (`unitForNewPortrait` in the pack), so a `git pull` in the picture folder is enough to use a new costume.

`npm run build` bundles the server into one file, so running teamdex needs Node and nothing else.

## Not built yet

The roster and wiki pages and the scraper. The scraper stays off until the Brown Dust 2 wiki's admins have been asked,
because its robots.txt disallows the API path.
