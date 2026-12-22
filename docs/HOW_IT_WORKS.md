# How teamdex works

teamdex has two kinds of data, and the design follows from keeping them apart.

1. **Game data** (units, costumes, skills, buffs) is the same for every player and changes only when a game patches.
   A scheduled scraper reads the game's community wiki through the MediaWiki API, writes normalized JSON into
   `data/<game>/`, and opens a pull request. A maintainer reviews the diff; merged data builds into static pages.
2. **Player data** (roster, teams, notes) is private. It lives in Postgres behind a small API, protected by forced
   row-level security.

## Repository layout

| Path            | What lives there                                                                |
| --------------- | ------------------------------------------------------------------------------- |
| `packages/core` | The game-agnostic core: the game pack contract, team validation, buff coverage. |
| `games/<game>`  | One game pack per game: its rules, content modes and buff categories.           |
| `data/<game>`   | Scraped, reviewed game data (CC BY-SA, see `data/LICENSE.md`). Empty for now.   |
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

## Not built yet

The web app (Astro), the scraper, the database and sign-in come in the next milestones. The scraper stays off until
the Brown Dust 2 wiki's admins have been asked, because its robots.txt disallows the API path.
