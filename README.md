# teamdex

A personal wiki and team builder for team-based games. Game data comes from community wikis through
**game packs**, so any game can be added without changing the core. Brown Dust 2 is the first pack.

**Status:** private, for one person, running on one PC.

## Use

Double-click `Start teamdex.cmd`. The first time it builds itself, which needs the internet once.

## Develop

```sh
npm run setup   # once: checks Node, installs the exact packages, builds
npm run dev     # http://localhost:5179, reloads as you save; uses its own copy of your teams
npm run check   # types, lint, format and all tests
npm run build && npm start   # http://localhost:5178
```

Requires Node 22 (see `.nvmrc`). In VS Code, press F5 to run it, Ctrl+Shift+B to build, and accept the recommended
extensions.

## How it fits together

Start with [docs/HOW_IT_WORKS.md](docs/HOW_IT_WORKS.md).

## Licenses

- Code: MIT (`LICENSE`).
- Imported game data: the source wiki's license, CC BY-SA 4.0 for Brown Dust 2 (`data/LICENSE.md`).
- Unofficial fan project; see `NOTICE.md`.
