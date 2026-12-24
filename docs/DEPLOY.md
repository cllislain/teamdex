# Putting teamdex online

teamdex goes online with GitHub alone: GitHub Actions builds the site and GitHub Pages shows it. There is no server, no database,
no Vercel or Supabase, and no secret to add anywhere.

| Part         | What does it           | Where it is set up             |
| ------------ | ---------------------- | ------------------------------ |
| Code         | GitHub                 | `github.com/cllislain/teamdex` |
| Build, tests | GitHub Actions         | `.github/workflows/ci.yml`     |
| Website      | GitHub Pages           | Settings, Pages in the repo    |
| Teams        | Each visitor's browser | Nothing to set up              |

## Once

1. **Choose who may read the code.** GitHub shows a site for free only from a public repository. To keep the code private you need
   GitHub Pro. The site itself is open to anyone with the link either way.
   - Public: in the repo, Settings, General, Danger Zone, Change visibility. Everything in it becomes readable, with its history and
     the notes in `CLAUDE.md` and `docs/HANDOFF.md`.
   - Private: upgrade the account to GitHub Pro.
2. **Push.** `git push -u origin main`. The tests run. The site is not built yet, and the run says so.
3. **Turn the site on.** Settings, Pages, and under "Build and deployment" pick **GitHub Actions** as the source.
4. **Build it.** Actions, CI, Run workflow. After a few minutes the site is at https://cllislain.github.io/teamdex/.
5. **Bring your teams.** In teamdex on the PC: Settings, Save a copy. On the site: Settings, Load a copy.

## After that

Every push to `main` runs the tests and updates the site. A failed test leaves the old site as it is.

- Try the site before pushing: `npm run build:site`, then `npm run check:pages`.
- Take a change back: `git revert <commit>` and push.
- Take the site down: Settings, Pages, the three dots, Unpublish site.

## Where a visitor's data lives

In that visitor's own browser (IndexedDB), and nowhere else. The page's security policy forbids it to send anything to anyone, so
there is no account, no tracking and nothing about visitors for us to look after. GitHub itself logs the visitors' IP addresses.

The other side of that:

- A phone and a PC each have their own teams. Settings, Save a copy and Load a copy carry them over.
- Clearing the browser's data deletes them. Safari also does that by itself once you have used it for seven days without opening the site, so a copy matters most there.
- The site keeps how the last 14 days with changes began, in the same browser.

If the same teams should ever show up everywhere by themselves, that needs a sign-in and a database. Supabase would do both, with
the site staying on GitHub Pages. Plan that first (CLAUDE.md, rule 6).

## What is different online

|                 | On the PC                          | On the web                                |
| --------------- | ---------------------------------- | ----------------------------------------- |
| Pictures        | The game's, from the folder beside | Our own drawings, made by `apps/web/site` |
| Teams           | `teamdex-save.json`                | The visitor's browser                     |
| New pictures    | Settings, Get new pictures         | None                                      |
| Everything else | The same                           | The same                                  |

The game's art never goes online: the site is built from the repository, which holds none, and the build stops if anything but text,
fonts and drawings ends up in it.

## Before sharing the link widely

The numbers come from other people's sites. The Brown Dust 2 Wiki allows reuse with credit. GameKee, BD2DB and BD2 Guide have not
been asked, and `data/LICENSE.md` says to ask before publishing. Something like this is enough:

> Hi! I made teamdex, a free fan-made team builder for Brown Dust 2: https://cllislain.github.io/teamdex/. Its skill and SP
> numbers were read from your site, reworded, and credited to you with a link. Is that all right with you? If not, I will take
> them out.

Until they answer, the site asks search engines not to list it (`noindex` in `apps/web/vite.config.ts`).
