// Uses the running app the way its owner does, in a real browser. It never touches the real save file: saves stay in here.
//   npm run build && npm start        in one terminal
//   npm run check:site                in another (needs Chrome; or set CHROME_PATH)
// Add a folder to also get a picture of every page: npm run check:site -- C:\some\folder
import { join } from 'node:path';
import { chromium } from 'playwright-core';

const HOME = 'http://localhost:5178';
const pictures = process.argv[2];
const { CHROME_PATH, CHROME_ARGS } = process.env;
const browser = await chromium.launch({
  ...(CHROME_PATH ? { executablePath: CHROME_PATH } : { channel: 'chrome' }),
  args: CHROME_ARGS?.split(' ') ?? [],
});

const realSave = async () => JSON.stringify((await (await fetch(`${HOME}/api/start`)).json()).save);
const before = await realSave();

let failed = 0;
const ok = (name, pass, detail = '') => {
  if (!pass) failed++;
  console.log(`${pass ? 'PASS' : 'FAIL'} ${name}${pass ? '' : ` :: ${detail}`}`);
};

const slot = (unitId, row, col) => ({ unitId, row, col });
const startingSave = () => ({
  version: 2,
  theme: null,
  owned: {
    'liberta-dark-saintess': 1,
    'rou-red-riding-hood': 1,
    'teresse-beachside-angel': 1,
    'blade-young-lady': 0,
    'tyr-starlight-guardian': 1,
    'darian-prophetic-dream': 0,
    'rou-stray-cat': 5,
  },
  notes: {},
  gear: {},
  teams: [
    {
      id: 'nuke',
      name: 'Physical nuke',
      modeId: 'standard',
      slots: [
        slot('liberta-dark-saintess', 2, 1),
        slot('rou-red-riding-hood', 2, 2),
        slot('teresse-beachside-angel', 0, 1),
        slot('blade-young-lady', 1, 2),
        slot('tyr-starlight-guardian', 1, 1),
      ],
      held: [],
    },
  ],
  currentId: 'nuke',
});

/** A new visitor with a save of their own. */
async function visit(options) {
  const context = await browser.newContext(options);
  // The app's last save, sent while a page closes, gets past the route below. So a closing page keeps quiet here.
  await context.addInitScript(() => {
    addEventListener('pagehide', (e) => e.stopImmediatePropagation(), true);
  });
  const page = await context.newPage();
  const state = { save: startingSave(), saving: true, errors: [] };
  page.on('console', (m) => m.type() === 'error' && state.errors.push(m.text()));
  page.on('pageerror', (e) => state.errors.push(String(e)));
  await page.route('**/api/start', async (route) => {
    const answer = await (await route.fetch()).json();
    await route.fulfill({ json: { ...answer, save: state.save } });
  });
  await page.route('**/api/save', async (route) => {
    if (state.saving) state.save = route.request().postDataJSON();
    await route.fulfill({ status: state.saving ? 204 : 500 });
  });
  const open = async (path) => {
    await page.goto(HOME + path);
    await page.locator('h1').first().waitFor();
  };
  return { context, page, state, open };
}

const { page, state, open, context } = await visit({ viewport: { width: 1440, height: 900 } });
const text = (selector) => page.locator(selector).first().innerText();
const tiles = () => page.locator('main .grid > li').count();
const button = (name) => page.getByRole('button', { name, exact: true });
const saved = () => page.locator('.status', { hasText: /^Saved$/ }).waitFor();
const brokenPictures = () =>
  page.evaluate(async () => {
    const images = [...document.images];
    for (const image of images) image.loading = 'eager';
    await Promise.all(images.map((image) => image.decode().catch(() => undefined)));
    return images.filter((image) => image.naturalWidth === 0).map((image) => image.src);
  });

// ---- characters ----
await open('/');
ok('the first page lists all 88 characters', (await tiles()) === 88, await tiles());
ok('every picture loads', (await brokenPictures()).length === 0, (await brokenPictures()).slice(0, 3).join());
await button('Fire').click();
ok('filter by element', (await tiles()) === 16, await tiles());
await button('5★').click();
await page.getByRole('searchbox').fill('maid');
const maids = await page.locator('.tile-name').allInnerTexts();
ok('filters and search work together', maids.join() === 'Rubia,Liatris,Anastasia', maids.join());
await page.locator('.tile').first().click();
ok(
  'a tile opens its character',
  (await text('h1')) === 'Rubia' && page.url().endsWith('/characters/rubia'),
  page.url(),
);
await page.goBack();
ok('Back returns to the same filters', (await tiles()) === 3, await tiles());
await button('Clear filters').click();
ok('Clear filters', (await tiles()) === 88, await tiles());

// ---- a character ----
await open('/characters/rou');
ok('shows all her costumes', (await page.locator('.costume-picker button').count()) === 4);
await page.locator('.costume-picker button', { hasText: 'Stray Cat' }).click();
ok('choosing a costume shows it', (await text('.costume h2')) === 'Stray Cat', await text('.costume h2'));
ok('with SP at my level marked', (await text('td.now')) === '5', await text('td.now'));
const big = await page.locator('.big').getAttribute('src');
ok('and its own portrait', big === '/pictures/portrait/000506.png', big);
await page.getByLabel('Rou (Stray Cat): my level').selectOption('');
await page.locator('#notes').fill('Free costume');
await page.getByLabel('Weapon grade').selectOption('UR');
await page.getByLabel('Weapon main stat').selectOption('ATK');
await page.getByLabel('Weapon refined stat 1', { exact: true }).selectOption('ATK%');
await page.getByLabel('Weapon refined stat 1 rank').selectOption('A');
await saved();
await page.waitForTimeout(500);
await saved();
ok(
  'level, note and gear are saved',
  !('rou-stray-cat' in state.save.owned) &&
    state.save.notes['rou-stray-cat'] === 'Free costume' &&
    state.save.gear.rou?.[0]?.subs[0]?.rank === 'A',
  JSON.stringify([state.save.notes, state.save.gear]),
);
await page.reload();
ok(
  'and still there after a reload',
  (await page.locator('#notes').inputValue()) === 'Free costume' &&
    (await page.getByLabel('Weapon main stat').inputValue()) === 'ATK',
);

// ---- costumes ----
await open('/costumes');
ok('lists all 194 costumes', (await tiles()) === 194, await tiles());
ok('every costume picture loads', (await brokenPictures()).length === 0, (await brokenPictures()).slice(0, 3).join());
await button('Owned').click();
ok('only mine', (await tiles()) === 6, await tiles());
await open('/costumes?sp=1');
ok(
  'filter by SP',
  (await page.locator('.tile-info').allInnerTexts()).every((t) => /1 SP/.test(t)) && (await tiles()) > 0,
  await tiles(),
);
await open('/costumes?q=pool%20party');
ok('search finds the five Pool Party costumes', (await tiles()) === 5, await tiles());
await page.getByLabel('Lathel (Pool Party): my level').selectOption('3');
await page.locator('.tile').first().click();
ok(
  'a costume opens on its character',
  (await text('.costume h2')) === 'Pool Party' && (await text('td.now')) === '3',
  await text('h1'),
);

// ---- gear ----
await open('/gear');
ok(
  'my gear lists what I filled in',
  /Rou\s+UR \+9, ATK\s*ATK% A/.test(await text('main table tbody tr')),
  await text('main table tbody tr'),
);
ok('every gear picture loads', (await brokenPictures()).length === 0, (await brokenPictures()).slice(0, 3).join());

// ---- teams ----
const spot = (row, col) => page.locator(`[data-tile="${row},${col}"]`);
const at = async (row, col) => (await spot(row, col).getAttribute('aria-label')).split(': ')[1];
const middle = async (locator) => {
  const box = await locator.boundingBox();
  return [box.x + box.width / 2, box.y + box.height / 2];
};
const drag = async (from, to, { drop = true } = {}) => {
  await from.scrollIntoViewIfNeeded();
  const [x0, y0] = await middle(from);
  const [x1, y1] = Array.isArray(to) ? to : await middle(to);
  await page.mouse.move(x0, y0);
  await page.mouse.down();
  await page.mouse.move((x0 + x1) / 2, (y0 + y1) / 2, { steps: 4 });
  await page.mouse.move(x1, y1, { steps: 4 });
  if (drop) await page.mouse.up();
};
const inPool = (id) => page.locator(`[data-unit="${id}"]`);
state.save = { ...startingSave(), notes: {} };
await open('/teams');
ok('opens my team', (await at(1, 1)) === 'Tyr (Starlight Guardian), acts 5', await at(1, 1));
ok('adds up turn 1 at my levels', /19 of 15 SP, 4 short/.test(await text('.team-panel')), await text('.team-panel'));
await drag(spot(1, 1), spot(0, 3));
ok('drag to an empty tile', (await at(0, 3)).startsWith('Tyr') && (await at(1, 1)) === 'empty', await at(0, 3));
await drag(spot(1, 2), spot(2, 2));
ok(
  'drop on a teammate: they trade places',
  (await at(2, 2)).startsWith('Blade') && (await at(1, 2)).startsWith('Rou'),
  await at(2, 2),
);
await drag(spot(0, 3), spot(0, 0), { drop: false });
await page.keyboard.press('Escape');
await page.mouse.up();
ok('Escape cancels a drag', (await at(0, 3)).startsWith('Tyr') && (await at(0, 0)) === 'empty', await at(0, 3));
await drag(spot(2, 2), [1200, 850]);
ok('drag off the board takes a unit off', (await at(2, 2)) === 'empty', await at(2, 2));
for (let i = 0; i < 3; i++) await button('Undo').click();
ok(
  'Undo goes back to the start',
  (await at(1, 1)).startsWith('Tyr') && (await at(2, 2)).startsWith('Rou') && (await button('Undo').isDisabled()),
);

await drag(spot(2, 2), [1200, 850]);
await drag(inPool('rou-stray-cat'), spot(2, 2));
const cat = await spot(2, 2).locator('img').getAttribute('src');
ok(
  'Rou out, Stray Cat Rou in: her own portrait',
  (await at(2, 2)).startsWith('Rou (Stray Cat)') && cat === '/pictures/portrait/000506.png',
  `${await at(2, 2)} ${cat}`,
);
for (let i = 0; i < 2; i++) await button('Undo').click();
await drag(inPool('darian-prophetic-dream'), spot(0, 0));
ok(
  'a sixth unit is refused, with the reason',
  (await at(0, 0)) === 'empty' && /team is full/.test(await text('.hint')),
  await text('.hint'),
);
await inPool('rou-stray-cat').click();
await spot(0, 0).click();
ok('a second Rou is refused', /already here as Red Riding Hood/.test(await text('.hint')), await text('.hint'));
await button('Swap to Stray Cat').click();
ok('and can be swapped in', (await at(2, 2)).startsWith('Rou (Stray Cat)'), await at(2, 2));
await button('Undo').click();
await spot(1, 1).focus();
await page.keyboard.press('Enter');
await spot(1, 0).focus();
await page.keyboard.press('Enter');
ok('works by keyboard', (await at(1, 0)).startsWith('Tyr'), await at(1, 0));
await page.keyboard.press('Delete');
ok('Delete takes a unit off', (await at(1, 0)) === 'empty', await at(1, 0));
await page.keyboard.press('Control+z');
await page.keyboard.press('Control+z');
ok('Ctrl+Z undoes', (await at(1, 1)).startsWith('Tyr'), await at(1, 1));
await page.locator('.team-panel section').first().getByRole('button').click();
ok(
  'holding Tyr makes turn 1 fit',
  /14 of 15 SP, fits/.test(await text('.team-panel')) && (await at(1, 1)).endsWith('waits until turn 3'),
  await text('.team-panel'),
);
await button('Rou acts earlier').click();
ok('the order can change', (await at(2, 2)).endsWith('acts 1'), await at(2, 2));

await page.getByLabel('Content').selectOption('guild-raid');
ok('Guild Raid has 25 tiles', (await page.locator('[data-tile]').count()) === 25);
await drag(inPool('darian-prophetic-dream'), spot(4, 4));
ok('and room for more', (await at(4, 4)).startsWith('Darian'), await at(4, 4));
await button('New').click();
await button('Rename').click();
await page.getByLabel('Team name').fill('Magic');
await page.keyboard.press('Enter');
ok(
  'a new team can be named',
  (await page.getByLabel('Team', { exact: true }).locator('option:checked').innerText()) === 'Magic',
);
await button(/^All/).click();
ok('the list can show everyone', (await page.locator('.pool .grid > li').count()) === 194);
state.saving = false;
await drag(inPool('helena-b-rank-idol'), spot(1, 1));
await page.locator('.status.bad').waitFor();
ok('says so when saving fails', /Not saved/.test(await text('.status')));
state.saving = true;
await page.waitForTimeout(3600);
ok(
  'and saves once it can',
  (await text('.status')) === 'Saved' && state.save.teams[1].slots.length === 1,
  await text('.status'),
);
await button('Delete').click();
await button('Undo').click();
ok('Undo brings a deleted team back', (await page.getByLabel('Team', { exact: true }).locator('option').count()) === 2);
await open('/characters/helena');
await button('Add to team').click();
ok(
  '"Add to team" waits for a tile',
  /Pick a tile for Helena/.test(await text('.hint')) && page.url().endsWith('/teams'),
  await text('.hint'),
);
await open('/characters/nobody');
ok('an unknown address says so', (await text('h1')) === 'Not found', await text('h1'));
ok('no errors', state.errors.filter((e) => !/500/.test(e)).length === 0, state.errors.slice(0, 3).join(' | '));
await context.close();

// ---- by finger, on a phone ----
{
  const phone = await visit({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  await phone.open('/teams');
  await phone.page.locator('[data-tile="1,1"]').tap();
  await phone.page.locator('[data-tile="0,0"]').tap();
  ok(
    'phone: move a unit with two taps',
    /Tyr/.test(await phone.page.locator('[data-tile="0,0"]').getAttribute('aria-label')),
  );
  await phone.context.close();
}

// ---- every page, every size, both themes ----
const PAGES = {
  characters: '/characters',
  character: '/characters/tyr',
  costumes: '/costumes',
  gear: '/gear',
  teams: '/teams',
};
for (const [width, height] of [
  [1440, 900],
  [1024, 768],
  [768, 1024],
  [390, 844],
]) {
  for (const colorScheme of ['light', 'dark']) {
    const v = await visit({
      viewport: { width, height },
      colorScheme,
      ...(width < 700 && { isMobile: true, hasTouch: true }),
    });
    for (const [name, path] of Object.entries(PAGES)) {
      await v.open(path);
      const found = await v.page.evaluate((small) => {
        const seen = [...document.querySelectorAll('button, input, select, textarea, nav a')].filter(
          (e) => e.offsetParent,
        );
        const label = (e) => (e.getAttribute('aria-label') ?? e.labels?.[0]?.textContent ?? e.textContent).trim();
        return {
          wide: document.documentElement.scrollWidth - innerWidth,
          tight: small ? seen.filter((e) => !e.matches('.link') && e.offsetHeight < 38).map(label) : [],
          nameless: seen.filter((e) => !label(e) && !e.querySelector('img[alt]:not([alt=""])')).length,
          over: [...document.querySelectorAll('.grid > li')].filter((li) =>
            [...li.children].some((c) => c.offsetWidth > li.offsetWidth + 1),
          ).length,
        };
      }, width < 700);
      const fine = found.wide <= 0 && found.tight.length === 0 && found.nameless === 0 && found.over === 0;
      ok(
        `${name} at ${width}, ${colorScheme}`,
        fine && v.state.errors.length === 0,
        JSON.stringify([found, v.state.errors.slice(0, 2)]),
      );
      if (pictures)
        await v.page.screenshot({
          path: join(pictures, `${name}-${width}-${colorScheme}.png`),
          fullPage: width < 1000 && name !== 'costumes' && name !== 'characters',
        });
    }
    await v.context.close();
  }
}

await browser.close();
ok('the real save file is as it was', (await realSave()) === before);
console.log(failed === 0 ? 'All good.' : `${failed} failed.`);
process.exitCode = failed === 0 ? 0 : 1;
