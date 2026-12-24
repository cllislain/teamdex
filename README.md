# teamdex

A fan-made companion for Brown Dust 2 that looks like a retro games console: every team is a cartridge on a shelf. Build teams on
the board, play them out turn by turn, let it find the strongest team from the costumes you own, and look up all 194 costumes.

It comes in two editions from the same code:

- **On the web:** https://cllislain.github.io/teamdex/, once it is switched on ([docs/DEPLOY.md](docs/DEPLOY.md)). Your teams stay
  in your own browser. Every picture is our own drawing.
- **On your PC:** a small local server keeps the teams in one file and shows the game's pictures from a folder of your own.

## Use it on a PC

You need Windows and Node 22 or newer. Get this repository into a folder of its own, then double-click `Start teamdex.cmd`. The first
time it builds itself, which needs the internet once. Your teams are saved in `teamdex-save.json`, beside the repository folder.

`npm run setup` says how to add the game's pictures. Without them you see letters on a colour.

## Work on it

```sh
npm run setup         # once: checks Node, installs the exact packages, builds
npm run dev           # http://localhost:5179, reloads as you save; uses its own copy of your teams
npm run check         # types, lint, format and all tests
npm run build         # the PC edition; then npm start, http://localhost:5178
npm run check:site    # uses the running PC edition in a real Chrome
npm run build:site    # the web edition, into apps/web/dist/site
npm run check:pages   # uses the web edition in a real Chrome
```

In VS Code, press F5 to run it, Ctrl+Shift+B to build, and accept the recommended extensions.

## Read more

- [docs/HOW_IT_WORKS.md](docs/HOW_IT_WORKS.md): the parts, the data and the rules between them.
- [docs/DEPLOY.md](docs/DEPLOY.md): putting it online, and where a visitor's data lives.
- [docs/RELEASE_NOTES.md](docs/RELEASE_NOTES.md): what changed.
- [docs/HANDOFF.md](docs/HANDOFF.md): the working notes, newest at the end.

## Licenses

- Code and drawings: MIT (`LICENSE`).
- Game data: see `data/LICENSE.md`. Each source keeps its own terms and its credit.
- Brown Dust 2, its characters and its art belong to NEOWIZ and GAMFS N. This is an unofficial fan project, and this repository holds none
  of the game's art. See `NOTICE.md`.
