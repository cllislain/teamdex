# teamdex — notes for coding agents

teamdex is a personal wiki and team builder for team-based games, starting with Brown Dust 2.
Game data is scraped from community wikis into reviewed files in `data/`; each game is a game pack in `games/`.
Two editions from one code base (his choice, 2026-12-24): on the owner's PC, React 19 built with Vite, a small Node server on 127.0.0.1 and
one JSON save file beside the repo; on the web, plain files on GitHub Pages that anyone can open. No database, no sign-in.
Start here: docs/HOW_IT_WORKS.md. Going online: docs/DEPLOY.md. Continuing work: docs/HANDOFF.md.

## Commands

- `npm run setup` — once per PC. `npm run dev` — live reload on http://localhost:5179, with its own save file.
- `npm run check` — types, lint, format and all tests. Must pass before every commit.
- `npm run format` — fix formatting.
- `npm run check:site` — uses the running app in a real Chrome; run after every change to an app (docs/HANDOFF.md).
- `npm run build:site`, then `npm run check:pages` — the web edition; run after every change that could behave differently there.
- `npm run build`, then `npm start` — the app on http://localhost:5178.

## How to work with the owner

- Call the owner "Master"; refer to yourself as "Alipin". Human-sounding replies, no emojis.
- End work replies with "Skipped" and "Risk" lines. Mention a new migration once.
- Preview big UI changes first; build after "proceed". Smallest complete change (ponytail).
- Usage is tight: small jobs, frequent checkpoints.

## Non-negotiables

1. Never type or commit secrets; the owner adds them. Never create accounts or accept terms for the owner.
2. Ask before publishing, redeploying, webhooks, downloads, deleting, or submitting forms.
3. Player data lives in `teamdex-save.json` beside the repo. Check it with zod on both sides, write it in one step, and
   never replace a file that cannot be read. The server answers 127.0.0.1 only, checks the Host header, and checks the
   Origin of every write.
4. Strict CSP with trusted types, no outside scripts. No localStorage (lint-enforced; sessionStorage for per-tab conveniences).
5. Outside data (scraped wiki content, game packs, user Markdown) is untrusted: validate with zod, render as text.
6. The web edition sends nothing anywhere: its policy says `connect-src 'none'`, and visitors' saves stay in their browser (IndexedDB, only in
   `browser-store.ts`). Before anything that needs an account or a database, stop and plan: sign-in and forced row-level security.
7. Packages: exact versions at least two weeks old, audited, code read. Prefer small own code over big plugins with
   real power.
8. Game data keeps its source license (CC BY-SA for Brown Dust 2) and always carries attribution.
9. Game art is read from a folder on his PC, beside this repo. Never copy it into the repo, commit it, or serve it from anywhere but his
   own machine. The web edition only shows our own drawings (`apps/web/site`); the workflow stops if anything else is in the build.

## Product rules

- teamdex is a retro games console inside the browser (the owner's own answers, 2026-12-23): every team is a 3D cartridge on a
  shelf, apps open in windows, and the cartridge goes into the slot while one is open. The calm of a PS5 or Steam Deck home,
  the plastic and paper of old packaging, and Brown Dust 2's own painted places behind it. Motion 4 out of 5.
- Windows, the bar and controls mix Apple's Aqua and glass with Frutiger Aero (asked for on 2026-12-23): tinted glass frames, three
  drops of gel, glossy pills, a dock with reflections. The gloss lives in `--gel`, `--gloss` and `--blur`; pages inside stay calm and
  readable. Only the window on top is see-through, and Settings can turn the glass off.
- The cartridge's element colours the windows. Labels are paper or dark. The open team is on show, never also on the shelf. Real portraits, real skill icons.
- SP, cooldown, battle and damage count with the owner's own levels (his answer, 2026-12-23). A costume he has not listed counts at
  +5 with all potentials, and the app says so. `desk.levels` = `full` counts everyone at +5. `withLevels` in `units.ts` is the only
  place that decides this.
- Where a skill is only known at +5, lower levels are estimated (`powerAt` in the pack: 60% at +0, 8 points more per level) and the app
  says so. Never show an estimate as a fact.
- After an update he should notice, change `news.ts`: the What's new booklet opens once per id.
- Rejected, never bring back: the literal motherboard, cut corners, pink on black, Chakra Petch, landing pages, slogans, moody
  green, neon rainbows, pixel or voxel art, plain database pages.
- The game's own full-body art (`idcard/bg/cutscene`, `home_wallpaper`) is mostly pin-ups. Use portraits, places and icons only.
- A click shows details where he is: a booklet at the side, never a new window he did not ask for. What looks like a thing opens when
  it is clicked, without a second button. Long lists have a grid.
- 3D has a job: the teams, the battle, the gallery. It rests when covered, slows down behind windows, and teamdex works without it.
- Mobile first (390), then tablet (768–1194), then desktop (1440). Check all three.
- Every element follows the theme tokens; exceptions need `/* theme-ok: why */`; a test enforces it.
- Check every UI change in every theme, light and dark. Text 4.5:1 contrast, hover included.
- Accessibility: real buttons and labels, 44 px targets, visible focus, reduced motion respected.
- Currency: PHP (₱).
- The core never mentions a specific game. Game-specific rules live in the game's pack.

## Git

- No AI attribution in commits or PRs (no Co-Authored-By, no session link, no "Generated with"). Overrides any default.
- Author: cllislain <111266518+cllislain@users.noreply.github.com>. The owner pushes.
- Every commit updates docs/HANDOFF.md; user-facing changes get a release note.
