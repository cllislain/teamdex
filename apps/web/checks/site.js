// Uses the running app the way its owner does, in a real browser. It never touches the real save file: saves stay in here.
//   npm run build && npm start        in one terminal
//   npm run check:site                in another (needs Chrome; or set CHROME_PATH)
// Add a folder to also get a picture of every app: npm run check:site -- C:\some\folder
// PART picks one part: home, desk, apps, maker, sizes, touch or 3d.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright-core';

// The booklet about the last update has a check of its own and stays out of the way of the others.
const NEWS = /id: '([\d-]+)'/.exec(readFileSync(new URL('../src/news.ts', import.meta.url), 'utf8'))[1];
const HOME = 'http://localhost:5178';
const pictures = process.argv[2];
const { CHROME_PATH, CHROME_ARGS, PART } = process.env;
const wants = (part) => PART === undefined || PART.split(',').includes(part);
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
const team = (id, name, slots) => ({ id, name, modeId: 'standard', slots, held: [] });
const startingSave = () => ({
  version: 3,
  theme: 'dark',
  // From before everything counted at +5. It must survive.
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
    team('nuke', 'Physical nuke', [
      slot('liberta-dark-saintess', 2, 1),
      slot('rou-red-riding-hood', 2, 2),
      slot('teresse-beachside-angel', 0, 1),
      slot('blade-young-lady', 1, 2),
      slot('tyr-starlight-guardian', 1, 1),
    ]),
    team('bleed', 'Valze, Night of Betrayal', [
      slot('granhildr-comeback-idol', 0, 1),
      slot('teresse-beachside-angel', 2, 1),
      slot('diana-adventurer-of-the-unknown', 1, 2),
      slot('helena-sunny-inn-hand', 2, 2),
      slot('valze-night-of-betrayal', 1, 1),
    ]),
  ],
  currentId: 'nuke',
  potentials: [],
  favourites: [],
  stats: {},
  fight: { def: 0, mres: 0, element: null, targets: 1, lastTurn: 5, spPerTurn: 0, spPerBasic: 1 },
  plans: {},
  tiers: [{ id: 'mine', name: 'My tier list', rows: ['S', 'A', 'B', 'C', 'D'].map((name) => ({ name, units: [] })) }],
  tasks: [
    { id: 'a', text: 'Daily missions', every: 'day', done: null },
    { id: 'b', text: 'Guild Raid', every: 'week', done: null },
  ],
  codes: [{ code: 'BD2RADIOSANTA', gives: '3 draw tickets', until: '2027-01-31', used: false }],
  files: [],
  pulls: [],
  bin: [],
  best: null,
  desk: {
    accent: 'auto',
    scene: 'off',
    volume: 0,
    startup: false,
    clock24: false,
    resetHour: 0,
    windows: [],
    seen: NEWS,
  },
});

/** A new visitor with a save of their own. */
async function visit(options, change = () => {}) {
  const context = await browser.newContext(options);
  // The app's last save, sent while a page closes, gets past the route below. So a closing page keeps quiet here.
  await context.addInitScript(() => {
    addEventListener('pagehide', (e) => e.stopImmediatePropagation(), true);
    addEventListener('visibilitychange', (e) => e.stopImmediatePropagation(), true);
  });
  const page = await context.newPage();
  const save = startingSave();
  change(save);
  const state = { save, saving: true, errors: [] };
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
    await page.locator('.console').waitFor();
  };
  /** Waits until the app has nothing left to save. */
  const saved = async () => {
    await page.waitForTimeout(80);
    await page.locator('.status', { hasText: /^Saved$/ }).waitFor();
  };
  const win = (name) => page.getByRole('dialog', { name, exact: true });
  /** The booklet beside a window, or at home. */
  const booklet = (name) => page.getByRole('region', { name: `Booklet: ${name}`, exact: true });
  const button = (name, scope = page) => scope.getByRole('button', { name, exact: typeof name === 'string' });
  const drag = async (fromX, fromY, toX, toY) => {
    await page.mouse.move(fromX, fromY);
    await page.mouse.down();
    await page.mouse.move((fromX + toX) / 2, (fromY + toY) / 2, { steps: 4 });
    await page.mouse.move(toX, toY, { steps: 4 });
    await page.mouse.up();
  };
  const center = async (locator) => {
    await locator.scrollIntoViewIfNeeded();
    const b = await locator.boundingBox();
    return [b.x + b.width / 2, b.y + b.height / 2];
  };
  const move = async (from, to) => drag(...(await center(from)), ...(await center(to)));
  return { context, page, state, open, saved, win, booklet, button, drag, center, move };
}
const DESKTOP = { viewport: { width: 1440, height: 900 } };

if (wants('home')) {
  const { page, state, open, saved, win, booklet, button, context } = await visit(DESKTOP);
  await open('/');
  const shelf = page.getByRole('list', { name: 'Shelf' });
  const now = page.getByRole('region', { name: 'This team' });
  const title = () => now.getByRole('heading').innerText();
  const root = (name) => page.evaluate((n) => document.documentElement.dataset[n], name);
  ok('the shelf holds the other teams, and room for a new one', (await shelf.getByRole('button').count()) === 2);
  ok('the open team is on show', (await title()) === 'Physical nuke' && (await now.locator('.party li').count()) === 5);
  ok('its element sets the plastic', (await root('accent')) === 'wind', await root('accent'));
  await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(100);
  ok('an arrow key picks the next one', (await title()).startsWith('Valze'), await title());
  ok('the plastic follows', (await root('accent')) === 'dark');
  // Teresse is +1 on his list, and costs more there than at +5.
  ok(
    'it says when turn 1 costs too much, at his levels',
    (await now.innerText()).includes('18 of 15 SP on turn 1, 3 short'),
    await now.innerText(),
  );
  ok('Enter can go on from there', await button('Open team', now).evaluate((e) => e === document.activeElement));
  ok('the one before is back on the shelf', await button('Physical nuke', shelf).isVisible());
  await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(100);
  ok('after the last comes the first', (await title()) === 'Physical nuke', await title());
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('r');
  const formation = page.getByRole('list', { name: 'Formation' });
  ok('R turns the cartridge over', (await formation.innerText()).includes('Valze, row 2 from the enemy, column 2'));
  await button('Formation', now).click();
  ok('and back', (await formation.count()) === 0);
  await button('Physical nuke', shelf).click({ button: 'right' });
  await page.getByRole('menuitem', { name: 'Put in the bin' }).click();
  await page.waitForTimeout(100);
  ok(
    'a right click can bin another team',
    (await title()).startsWith('Valze') && (await shelf.getByRole('button').count()) === 1,
  );
  await button('Undo', page.locator('.toast')).click();
  await page.waitForTimeout(100);
  ok('and Undo brings it back', (await shelf.getByRole('button').count()) === 2);
  await button('Physical nuke', shelf).click();
  await saved();
  ok('a click picks one too, and it is saved', state.save.currentId === 'nuke');
  await button('Fight', now).click();
  await win('Battle').waitFor();
  ok('Fight opens the battle', true);
  await page.waitForTimeout(400);
  ok('the shelf steps aside', !(await shelf.isVisible()));
  await button('Close Battle').click();
  await button('Open team', now).click();
  const teams = win('Teams');
  await teams.waitFor();
  ok('Open team opens the board', true);
  await teams.locator('.place-now').click();
  await button('Neon street', teams).click();
  await saved();
  ok('a team can move house', state.save.teams[0].place === 'neon', state.save.teams[0].place);
  await page.keyboard.press('Alt+d');
  const picture = () => page.locator('img.backdrop').getAttribute('src');
  ok('and home shows it', (await picture()).endsWith('/1002.png'), await picture());
  await button('New team', shelf).click();
  // The board opens a moment later, and only then can it be sent away again.
  await teams.waitFor();
  await page.keyboard.press('Alt+d');
  ok('a new team takes the stage', (await shelf.getByRole('button').count()) === 3);
  await button('Build team', now).waitFor();
  ok('an empty team offers to be built', true);
  await button('Physical nuke', shelf).click();
  await now.getByRole('link', { name: 'Tyr' }).click();
  await booklet('Tyr').waitFor();
  ok('a face opens its booklet, not a window', (await page.locator('.window:visible').count()) === 0);
  await button('Next character', booklet('Tyr')).click();
  await page.waitForTimeout(150);
  ok('and turns its page', (await booklet('Tyr').count()) === 0 && (await page.locator('.booklet').count()) === 1);
  await page.keyboard.press('Escape');
  ok('Escape puts it away', (await page.locator('.booklet').count()) === 0);
  await page.keyboard.press('Alt+d');
  await button('Valze, Night of Betrayal', shelf).click({ button: 'right' });
  await page.getByRole('menuitem', { name: 'Rename' }).click();
  await win('Teams').getByRole('textbox', { name: 'Team name' }).fill('Bleed');
  await page.keyboard.press('Enter');
  await saved();
  ok(
    'a cartridge can be renamed from its menu',
    state.save.teams.some((t) => t.name === 'Bleed'),
  );
  ok('no errors at home', state.errors.length === 0, state.errors.slice(0, 3).join(' | '));
  await context.close();
}

if (wants('desk')) {
  const { page, state, open, saved, win, booklet, button, drag, context } = await visit(DESKTOP);
  const icon = (name) => page.getByRole('navigation', { name: 'Apps' }).getByRole('button', { name, exact: true });
  const isTop = (name) => win(name).evaluate((e) => e.classList.contains('top'));
  /** Measures a window once it has stopped moving. */
  const box = async () => {
    await win('Teams').evaluate((e) => Promise.all(e.getAnimations().map((a) => a.finished.catch(() => undefined))));
    const b = await win('Teams').boundingBox();
    return Object.fromEntries(Object.entries(b).map(([k, v]) => [k, Math.round(v)]));
  };
  const show = async () => JSON.stringify(await box());

  // ---- windows ----
  await open('/');
  ok('starts at home', (await page.locator('.window').count()) === 0);
  await icon('Characters').click();
  ok('a key opens its app', await win('Characters').isVisible());
  ok('the address follows', page.url() === `${HOME}/characters`, page.url());
  await icon('Teams').click();
  await page.waitForTimeout(250);
  ok('the newest window is on top', await isTop('Teams'));
  const at = await box();
  await icon('Characters').click();
  ok('its key brings a window up', await isTop('Characters'));
  await page.goBack();
  await page.waitForTimeout(100);
  ok('Back returns to the window before', page.url() === `${HOME}/teams` && (await isTop('Teams')), page.url());

  await drag(at.x + 200, at.y + 20, at.x + 230, at.y + 70);
  const moved = await box();
  ok('a window moves with its title bar', moved.x - at.x === 30 && moved.y - at.y === 50, await show());
  const [right, bottom] = [moved.x + moved.width, moved.y + moved.height];
  await drag(right - 1, bottom - 1, right - 201, bottom - 101);
  const smaller = await box();
  ok(
    'a corner resizes it',
    moved.width - smaller.width === 200 && moved.height - smaller.height === 100,
    `${JSON.stringify(moved)} ${await show()}`,
  );
  await drag(smaller.x + 200, smaller.y + 20, 2, 400);
  const left = await box();
  ok('the left edge snaps it to half', left.x === 0 && left.width === 720 && left.height === 824, await show());
  await drag(200, 20, 700, 1);
  ok('the top edge fills the screen', (await box()).width === 1440, await show());
  await win('Teams')
    .locator('.titlebar')
    .dblclick({ position: { x: 300, y: 10 } });
  ok('a double click brings the old size back', (await box()).width === smaller.width, await show());
  await button('Minimise Teams').click();
  ok('minimise hides it', !(await win('Teams').isVisible()));
  await icon('Teams').click();
  ok('and its key brings it back', await win('Teams').isVisible());
  await win('Teams').focus();
  await page.keyboard.press('Alt+ArrowRight');
  await page.waitForTimeout(600);
  ok('Alt and an arrow snaps it', (await box()).x === 720, await show());
  await saved();
  await page.reload();
  await win('Teams').waitFor();
  await page.waitForTimeout(700);
  ok('windows are where they were after a reload', (await box()).x === 720 && (await win('Characters').count()) === 1);
  await page.keyboard.press('Alt+d');
  ok('Alt D goes home', (await page.locator('.window:visible').count()) === 0);
  await page.mouse.click(700, 500, { button: 'right' });
  await page.getByRole('menuitem', { name: 'Settings' }).click();
  ok('the right click menu opens an app', await win('Settings').isVisible());
  await button('Close Settings').click();
  ok('close removes it', (await win('Settings').count()) === 0);

  // ---- the bar ----
  await icon('Gallery').click({ button: 'right' });
  await page.getByRole('menuitem', { name: 'Take off the bar' }).click();
  ok('a key can leave the bar', (await icon('Gallery').count()) === 0);
  await button('All apps').click();
  await page
    .locator('.start-apps')
    .getByRole('button', { name: /^Guide/ })
    .click({ button: 'right' });
  await page.getByRole('menuitem', { name: 'Keep on the bar' }).click();
  ok('and another app can get one', await icon('Guide').isVisible());
  await page.keyboard.press('Alt+1');
  await win('Characters').waitFor();
  await page.keyboard.press('/');
  ok(
    'a slash goes to the search',
    await win('Characters')
      .getByRole('searchbox')
      .evaluate((e) => e === document.activeElement),
  );
  await icon('Characters').click({ button: 'middle' });
  ok('a middle click closes the window', (await win('Characters').count()) === 0);
  await icon('Teams').click();
  const wide = await box();
  await drag(wide.x + 300, wide.y + 20, wide.x + 260, wide.y + 90);
  const put = await show();
  await button('Close Teams').click();
  await icon('Teams').click();
  await win('Teams').waitFor();
  ok('a window opens where it was closed', (await show()) === put, `${put} ${await show()}`);

  // ---- start menu and search ----
  await page.keyboard.press('Control+k');
  const search = page.getByRole('combobox', { name: 'Search everything' });
  await search.fill('dominant san');
  const hit = await page.locator('.hits [role=option]').first().innerText();
  ok('search finds a costume', hit.includes('Dominant Santa'), hit);
  await page.keyboard.press('Enter');
  await booklet('Valze').waitFor();
  ok('Enter opens it on the right costume', (await booklet('Valze').innerText()).includes('Hits for 500% M.ATK'));
  await button('Open in a window', booklet('Valze')).click();
  await win('Valze').waitFor();
  ok('a booklet can become a window', page.url().endsWith('?costume=valze-dominant-santa'), page.url());
  await button('All apps').click();
  ok('all 21 apps are listed', (await page.locator('.start-apps button').count()) === 21);
  await page.keyboard.press('Escape');
  ok('Escape closes it', (await page.locator('.start').count()) === 0);

  // ---- settings, backup, saving ----
  await open('/settings');
  const settings = win('Settings');
  const root = (name) => page.evaluate((n) => document.documentElement.dataset[n], name);
  await button('Dark', settings.getByRole('group', { name: 'Labels' })).click();
  ok('dark labels', (await root('theme')) === 'dark');
  await button('Water', settings).click();
  ok('the colour', (await root('accent')) === 'water');
  await button('Solid', settings).click();
  const blur = () => settings.evaluate((e) => getComputedStyle(e).backdropFilter);
  ok('windows without glass', (await blur()) === 'none', await blur());
  await button('Glass', settings).click();
  ok('windows with glass', (await blur()).includes('blur'), await blur());
  const [download] = await Promise.all([page.waitForEvent('download'), button('Save a copy', settings).click()]);
  const copy = await download.path();
  ok('a backup is a file', download.suggestedFilename().startsWith('teamdex-backup-'));
  await button('Paper', settings).click();
  const picker = settings.locator('input[type=file]');
  await picker.setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{"a":1}') });
  await settings.getByRole('alert').waitFor();
  ok('a wrong file is refused', (await root('theme')) === 'light');
  await picker.setInputFiles(copy);
  await page.waitForFunction(() => document.documentElement.dataset.theme === 'dark');
  ok('a backup loads', true);
  state.saving = false;
  await button('Fire', win('Settings')).click();
  await page.locator('.status.bad').waitFor();
  ok('it says when saving fails', true);
  state.saving = true;
  await page.locator('.status', { hasText: /^Saved$/ }).waitFor({ timeout: 8000 });
  ok('and saves once it can', state.save.desk.accent === 'fire');
  state.errors = state.errors.filter((e) => !e.includes('500'));

  // ---- power ----
  await button('All apps').click();
  await button('Shut down').click();
  ok('shuts down', await button('Press any key to start').isVisible());
  await page.keyboard.press('x');
  await page.locator('.console').waitFor();
  ok('and starts again', true);
  await open('/nowhere');
  ok('an address with nothing behind it says so', (await page.locator('.toast').innerText()).includes('nothing at'));
  ok('no errors in the windows', state.errors.length === 0, state.errors.slice(0, 3).join(' | '));
  await context.close();
}

if (wants('apps')) {
  const { page, state, open, saved, win, booklet, button, drag, center, move, context } = await visit(DESKTOP);
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: HOME });
  const tiles = (scope) => scope.locator('.grid > li').count();

  // ---- a character ----
  await open('/characters/valze?costume=valze-dominant-santa');
  const valze = win('Valze');
  ok('shows what the skill does', (await valze.locator('.skill').innerText()).includes('Hits for 500% M.ATK'));
  await button('Favourite', valze).click();
  await valze.getByRole('textbox', { name: 'My notes' }).fill('after Helena');
  await valze.getByRole('combobox', { name: 'Weapon grade' }).selectOption('UR');
  await saved();
  const { favourites, notes, gear, owned } = state.save;
  ok(
    'favourite, notes and gear are saved',
    favourites[0] === 'valze' && notes['valze-dominant-santa'] === 'after Helena' && gear.valze[0].grade === 'UR',
  );
  ok('what was written down before is still there', owned['rou-stray-cat'] === 5);
  await valze.getByRole('button', { name: /^Night of Betrayal/ }).click();
  await button('+0', valze).click();
  ok('a skill can be read at any level', (await valze.locator('.skill').innerText()).includes('Bleed: 300% M.ATK'));

  // ---- lists ----
  await open('/characters');
  const people = win('Characters');
  ok('lists all 88 characters', (await tiles(people)) === 88, String(await tiles(people)));
  await button('Fire', people).click();
  await button('5★', people).click();
  await people.getByRole('searchbox').fill('maid');
  ok('filters and search work together', (await tiles(people)) === 3, String(await tiles(people)));
  ok('filters are in the address', /element=fire.*q=maid/.test(page.url()), page.url());
  await button('Clear filters', people).click();
  ok('Clear filters', (await tiles(people)) === 88);
  await button('Favourites', people).click();
  ok('favourites', (await tiles(people)) === 1);
  await open('/costumes');
  await win('Costumes').locator('[data-costume="rou-red-riding-hood"]').click({ button: 'right' });
  await page.getByRole('menuitem', { name: 'Raise to +2' }).click();
  await saved();
  ok('a right click raises a level', state.save.owned['rou-red-riding-hood'] === 2);
  await page.keyboard.press('Control+z');
  await saved();
  ok('and Ctrl Z takes it back', state.save.owned['rou-red-riding-hood'] === 1);
  ok('lists all 194 costumes', (await tiles(win('Costumes'))) === 194);
  const broken = await page.evaluate(async () => {
    const images = [...document.images];
    for (const image of images) image.loading = 'eager';
    await Promise.all(images.map((image) => image.decode().catch(() => undefined)));
    return images.filter((image) => image.naturalWidth === 0).map((image) => image.src);
  });
  ok('every picture loads', broken.length === 0, broken.slice(0, 3).join());
  await open('/gallery');
  const gallery = win('Gallery');
  await gallery.locator('.mini').first().waitFor();
  ok('the gallery starts with all 194 in a grid', (await gallery.locator('.mini').count()) === 194);
  await gallery.getByRole('combobox', { name: 'Sort' }).selectOption('element');
  ok('and groups them', (await gallery.locator('.minis-all h3').allInnerTexts())[0].startsWith('Fire'));
  await gallery.locator('.mini[data-costume="valze-dominant-santa"]').click();
  await booklet('Valze').waitFor();
  ok(
    'a click opens the booklet',
    (await page.locator('.window').count()) === (await page.locator('.window[data-window]').count()),
  );
  await gallery.locator('.mini[data-costume="valze-night-of-betrayal"]').click();
  await booklet('Valze').getByText('Blade of Betrayal').waitFor();
  ok('another click shows that one', true);
  await button('Up close', gallery).click();
  await gallery.locator('.strip').waitFor();
  const inFront = () => gallery.getByRole('status').innerText();
  ok('up close it is in front', (await inFront()).startsWith('Valze (Night of Betrayal)'), await inFront());
  await gallery.locator('.strip [data-costume="tyr-starlight-guardian"]').click();
  await booklet('Tyr').waitFor();
  ok('the strip jumps to any other, and the booklet follows', (await inFront()).startsWith('Tyr'));
  await page.keyboard.press('Escape');
  await gallery.getByRole('button', { name: 'Open Tyr (Starlight Guardian)' }).press('Enter');
  await booklet('Tyr').waitFor();
  ok('the cartridge in front opens', true);
  await page.keyboard.press('Escape');
  await button('Grid', gallery).click();
  await page.waitForTimeout(150);
  ok(
    'back in the grid, that one is there',
    (await page.evaluate(() => document.activeElement?.getAttribute('data-costume'))) === 'tyr-starlight-guardian',
  );
  await open('/skills');
  const finder = win('Skill finder');
  ok('the skill finder holds every skill', (await finder.locator('.skill-list > li').count()) === 193);
  await finder.getByRole('combobox', { name: 'Gives' }).selectOption('matk');
  const givers = await finder.locator('.skill-list a').allInnerTexts();
  ok(
    'the skill finder finds M.ATK buffs',
    givers.includes('Helena, B-Rank Idol') && !givers.some((g) => g.startsWith('Tyr')),
    givers.join(),
  );
  await open('/gear');
  ok(
    'gear shows what the owner wrote down',
    (await win('Gear').locator('table').first().innerText()).includes('UR +9'),
  );

  // ---- what he owns, from an AI ----
  await open('/mine');
  const mine = win('My costumes');
  await button('Copy the instructions', mine).click();
  const told = await page.evaluate(() => navigator.clipboard.readText());
  ok('the instructions hold every name', told.includes('Valze: ') && told.includes('Starlight Guardian'));
  const [sheet] = await Promise.all([page.waitForEvent('download'), button('Picture sheet 5', mine).click()]);
  ok('a picture sheet is a file', sheet.suggestedFilename() === 'costumes-5.png');
  const answer = mine.getByRole('textbox', { name: 'The answer of the AI' });
  await answer.fill('I see many nice costumes!');
  await button('Read it', mine).click();
  ok('an answer without a list is refused', (await mine.getByRole('alert').innerText()).includes('no costume list'));
  const list = (costumes, unsure = []) => JSON.stringify({ format: 'teamdex-owned', version: 1, costumes, unsure });
  await answer.fill(
    'Here it is:\n```json\n' +
      list(
        [
          { character: 'Valze', costume: 'Dominant Santa', level: 3 },
          { character: 'Valze', costume: 'Night of Betrayel', level: 1 },
          { character: 'Helena', costume: 'B-Rank Idol', level: null },
        ],
        ['Row 3, too dark'],
      ) +
      '\n```',
  );
  await button('Read it', mine).click();
  ok(
    'it says what was read',
    (await mine.getByRole('status').innerText()).startsWith('2 read, 1 to check, 1 not recognised'),
  );
  const had = Object.keys(state.save.owned).length;
  const level = (name) => mine.getByRole('combobox', { name: `Level of ${name}` });
  ok('a guess waits for a yes', (await level('Valze (Night of Betrayal)').inputValue()) === '');
  await level('Valze (Night of Betrayal)').selectOption('1');
  await button('Save 3 costumes', mine).click();
  await saved();
  ok(
    'the list is saved beside the old one',
    state.save.owned['valze-dominant-santa'] === 3 &&
      state.save.owned['valze-night-of-betrayal'] === 1 &&
      state.save.owned['rou-stray-cat'] === 5 &&
      Object.keys(state.save.owned).length === had + 3,
    JSON.stringify(state.save.owned),
  );
  await button(/^Open for all/, mine).click();
  await saved();
  ok(
    'potentials open for the whole list',
    state.save.potentials.length === had + 3,
    String(state.save.potentials.length),
  );
  await level('Valze (Dominant Santa)').selectOption('5');
  await saved();
  ok('a level can be changed by hand', state.save.owned['valze-dominant-santa'] === 5);
  await open('/mine?page=read');
  await mine.locator('input[type=file]').setInputFiles(
    ['Tyr', 'Tyr'].map((character, i) => ({
      name: `answer-${i}.json`,
      mimeType: 'application/json',
      buffer: Buffer.from(list([{ character, costume: ['Starlight Guardian', 'Innocent Bunny'][i], level: i }])),
    })),
  );
  await mine.getByRole('checkbox', { name: /^Forget the/ }).check();
  await button('Save 2 costumes', mine).click();
  await saved();
  ok('several files, instead of the old list', Object.keys(state.save.owned).length === 2);
  await open('/characters/tyr?costume=tyr-starlight-guardian');
  const tyr = win('Tyr');
  await tyr.getByRole('combobox', { name: /^Level of/ }).selectOption('4');
  await tyr.getByRole('checkbox', { name: 'Skill potentials open' }).check();
  await saved();
  ok(
    'level and potentials are set on the character page',
    state.save.owned['tyr-starlight-guardian'] === 4 && state.save.potentials.includes('tyr-starlight-guardian'),
  );
  await open('/costumes?q=starlight');
  ok('Costumes shows the level', (await win('Costumes').locator('.level').innerText()) === '+4');
  await open('/costumes?q=');
  await button('Mine', win('Costumes')).click();
  ok('Costumes can show only his', (await tiles(win('Costumes'))) === 2);
  await open('/lineups?q=tyr');
  await button('Details', win('Meta teams')).click();
  ok(
    'meta teams say who is missing',
    (await win('Meta teams').locator('.lineup').first().innerText()).includes('You have '),
  );
  await saved();
  ok('the view is kept', state.save.desk.views.lineups === 'details');
  await button('Grid', win('Meta teams')).click();
  await saved();

  // ---- teams ----
  await open('/teams');
  const teams = win('Teams');
  const tile = (row, col) => teams.locator(`[data-tile="${row},${col}"]`);
  const who = async (row, col) => (await tile(row, col).getAttribute('aria-label')).split(': ')[1];
  await page.waitForTimeout(250);
  ok('the board shows the open team', (await who(1, 1)).startsWith('Tyr'));
  ok(
    'he picks from what he has',
    (await teams.locator('.pool .tile').count()) === Object.keys(state.save.owned).length,
  );
  await button('All', teams).click();
  await move(tile(1, 1), tile(0, 3));
  ok('drag to an empty tile', (await who(0, 3)).startsWith('Tyr') && (await who(1, 1)) === 'empty');
  await move(teams.locator('[data-unit="darian-prophetic-dream"]'), tile(0, 3));
  ok('drag someone in over someone else', (await who(0, 3)).startsWith('Darian'), await who(0, 3));
  const face = tile(0, 3).locator('img');
  await face.evaluate((image) => image.decode());
  ok('she shows her portrait', await face.evaluate((i) => i.naturalWidth > 0 && i.src.includes('/pictures/portrait/')));
  await page.keyboard.press('Control+z');
  ok('Ctrl Z brings the other back', (await who(0, 3)).startsWith('Tyr'));
  await move(teams.locator('[data-unit="rou-stray-cat"]'), tile(0, 0));
  ok(
    'a second costume of a character is refused',
    (await page.locator('.toast').innerText()).includes('Rou is already here'),
  );
  await page
    .locator('.toast')
    .getByRole('button', { name: /Swap to/ })
    .click();
  ok('and offers to swap', (await who(2, 2)).includes('Stray Cat'));
  await drag(...(await center(tile(0, 3))), 1350, 780);
  ok('dropping her outside the board takes her off', (await who(0, 3)) === 'empty', await who(0, 3));
  await teams.locator('[data-unit="tyr-starlight-guardian"]').focus();
  await page.keyboard.press('Enter');
  await tile(1, 1).focus();
  await page.keyboard.press('Enter');
  ok('the keyboard can place her too', (await who(1, 1)).startsWith('Tyr'));
  await teams.locator('[data-tile="1,1"]').focus();
  await page.keyboard.press('Delete');
  await teams.locator('[data-unit="tyr-starlight-guardian"]').dblclick();
  await saved();
  ok(
    'a double click finds her a place',
    state.save.teams[0].slots.some((s) => s.unitId === 'tyr-starlight-guardian'),
  );
  await button('Copy as text', teams).click();
  ok(
    'a team can be copied as text',
    (await page.evaluate(() => navigator.clipboard.readText())).includes('1. Liberta'),
  );
  await teams.getByRole('button', { name: /Heal$/ }).click();
  const healers = await teams.locator('.pool .tile').count();
  ok('a missing buff shows who gives it', healers > 0 && healers < 60, String(healers));
  await button('Clear filters', teams).click();
  await button('Copy', teams).click();
  await button('Delete', teams).click();
  await saved();
  const names = () => state.save.teams.map((t) => t.name).join();
  ok('a deleted team goes to the bin', state.save.bin.length === 1 && state.save.teams.length === 2, names());
  await open('/bin');
  await button('Restore', win('Bin')).click();
  await saved();
  ok('and can come back', state.save.bin.length === 0 && state.save.teams.length === 3, names());
  await open('/lineups?q=');
  ok('all 100 meta teams are there', (await win('Meta teams').locator('.lineup').count()) === 100);
  await open('/lineups?q=dominant%20santa');
  await button(/^Copy .* to my teams$/, win('Meta teams'))
    .first()
    .click();
  await saved();
  const copied = state.save.teams.find((t) => t.id === state.save.currentId);
  ok(
    'a meta team is copied onto the board',
    copied.slots.length === 5 && copied.slots.at(-1).unitId === 'valze-dominant-santa',
    JSON.stringify(copied),
  );

  // ---- battle and damage ----
  await open('/characters/levia?costume=levia-track-and-field-captain');
  await win('Levia')
    .getByRole('combobox', { name: /^Level of/ })
    .selectOption('0');
  await saved();
  await open('/battle');
  const battle = win('Battle');
  const total = () => battle.locator('.total strong').innerText();
  const first = await total();
  ok('the battle adds up', /^[\d.]+[KM]$/.test(first), first);
  await button('Everyone +5', battle).click();
  const best = await total();
  await button('My levels', battle).click();
  ok('his own levels change the battle', best !== (await total()), `${best} ${await total()}`);
  await battle.getByRole('combobox', { name: 'Enemy element' }).selectOption('light');
  ok('the better element hits harder', (await total()) !== first, await total());
  const firstMove = battle.locator('.move').first();
  await firstMove.click();
  ok('a click changes what someone does', (await firstMove.innerText()).includes('Basic'), await firstMove.innerText());
  await button('Best order', battle).first().click();
  await page.locator('.toast').getByText(/order/).waitFor();
  ok('it looks for the best order', true);
  ok('all teams are ranked', (await battle.locator('.ranking:not(.helps) li').count()) === 4);
  await open('/damage');
  const damage = win('Damage');
  const average = async () => Number((await damage.locator('.results dd').first().innerText()).replaceAll(',', ''));
  ok('buffs come from the team by themselves', await damage.getByText(/who act first/).isVisible());
  await button('Clear', damage).click();
  const plain = await average();
  await damage.getByRole('button', { name: /^Take them from/ }).click();
  ok('buffs from the team raise the damage', (await average()) > plain * 1.5, `${plain} to ${await average()}`);
  await damage.getByRole('textbox', { name: 'M.ATK', exact: true }).fill('4053');
  await saved();
  ok('own numbers are saved', state.save.stats.valze.attack === 4053);

  // ---- the small apps ----
  await open('/tiers');
  const tiers = win('Tier list');
  await page.waitForTimeout(250);
  await move(tiers.locator('.pool-chips .chip').first(), tiers.locator('[data-tier="0"] .chips'));
  await saved();
  ok('a chip drops into a tier', state.save.tiers[0].rows[0].units.length === 1);
  await tiers.locator('.pool-chips .chip').first().click();
  await page.keyboard.press('2');
  await saved();
  ok('a number key does too', state.save.tiers[0].rows[1].units.length === 1);
  await button('Empty', tiers).click();
  await button('Undo', page.locator('.toast')).click();
  await saved();
  ok('an emptied list comes back', state.save.tiers[0].rows[1].units.length === 1);
  await button("Fill in BD2 Guide's", tiers).click();
  const chips = await tiers.locator('.tier .chip').count();
  ok('the guide fills the list', chips === 100, String(chips));
  await open('/today');
  await win('Today').getByRole('checkbox', { name: 'Daily missions' }).check();
  await win('Today').getByRole('textbox', { name: 'New task' }).fill('Feed the cat');
  await button('Add', win('Today')).click();
  await saved();
  ok('tasks are saved', state.save.tasks[0].done !== null && state.save.tasks.at(-1).text === 'Feed the cat');
  await button('All done', win('Today')).first().click();
  await saved();
  ok(
    'a whole day is ticked at once',
    state.save.tasks.filter((t) => t.every === 'day').every((t) => t.done !== null),
  );
  await open('/codes');
  await button('Copy', win('Codes')).first().click();
  ok('a code is copied', (await page.evaluate(() => navigator.clipboard.readText())) === 'BD2RADIOSANTA');
  await open('/pulls');
  const pulls = win('Pulls');
  await pulls.getByRole('searchbox').fill('nightmare bunny');
  await pulls.getByRole('button', { name: /Eclipse/ }).click();
  await button('Log it', pulls).click();
  await saved();
  ok(
    'a pull is logged, and is on his list',
    state.save.pulls.length === 1 && state.save.owned['eclipse-nightmare-bunny'] === 0,
  );
  await open('/files');
  await button('New note', win('Notes')).click();
  await booklet('Note 1').getByRole('textbox', { name: 'Text' }).fill('save for Valze');
  await saved();
  ok('a note is saved', state.save.files[0].text === 'save for Valze');
  await open('/terminal');
  const terminal = win('Terminal');
  const type = async (line) => {
    await terminal.getByRole('textbox', { name: 'Command' }).fill(line);
    await page.keyboard.press('Enter');
    return terminal.locator('[role=log] > div').last().innerText();
  };
  ok('the terminal knows skills', (await type('show dominant santa')).includes('Hits for'));
  ok('and says when it does not understand', (await type('dance')).includes('no command called dance'));
  await type('labels ink');
  await saved();
  ok('and changes the labels', state.save.desk.labels === 'ink');
  for (const command of ['help', 'apps', 'team', 'teams', 'meta valze', 'fight', 'today', 'roll', 'find rou']) {
    const said = await type(command);
    ok(`terminal: ${command}`, said.trim().split('\n').length > 1, said);
  }
  await open('/memory');
  const card = win('Pairs').locator('.memory button').first();
  await card.click();
  ok('a card turns over', !(await card.getAttribute('aria-label')).includes('face down'));
  await open('/guide?page=keys');
  ok('the guide lists the keys', (await win('Guide').innerText()).includes('Ctrl K'));
  ok('no errors in the apps', state.errors.length === 0, state.errors.slice(0, 3).join(' | '));
  await context.close();
}

// ---- every app at every size, with both labels ----
const APPS = [
  [
    'characters',
    'characters/valze',
    'costumes',
    'mine',
    'mine?page=list',
    'skills',
    'gear',
    'guide',
    'teams',
    'lineups',
    'damage',
    'maker',
    'mine?page=stats',
    'guide/new',
    'tiers',
  ],
  [
    'today',
    'pulls',
    'codes',
    'files',
    'terminal',
    'memory',
    'settings',
    'bin',
    'battle',
    'gallery',
    'gallery?card=valze-dominant-santa',
  ],
].flat();
for (const [width, height, touch] of [
  [390, 844, true],
  [768, 1024, true],
  [1194, 834, true],
  [1440, 900, false],
]) {
  if (!wants('sizes')) break;
  for (const labels of ['paper', 'ink']) {
    const v = await visit({ viewport: { width, height }, hasTouch: touch, isMobile: touch }, (s) => {
      s.desk.labels = labels;
    });
    const wide = [];
    const small = [];
    for (const app of APPS) {
      await v.open(`/${app}`);
      await v.page
        .locator('.window .app')
        .filter({ hasNotText: /^Loading$/ })
        .first()
        .waitFor();
      await v.page.waitForTimeout(200);
      const found = await v.page.evaluate(
        (least) => {
          const body = document.querySelector('.window.top .window-body');
          const buttons = document.querySelectorAll(
            '.window.top button:not(.link), .window.top select, .console button',
          );
          const tiny = [...buttons]
            .filter((e) => e.checkVisibility() && e.getBoundingClientRect().height < least)
            .map((e) => `${e.className} ${e.ariaLabel ?? e.textContent}`.trim().slice(0, 40));
          return { wide: body.scrollWidth > body.clientWidth + 1, tiny };
        },
        touch ? 38 : 26,
      );
      if (found.wide) wide.push(app);
      small.push(...found.tiny.map((t) => `${app}: ${t}`));
      if (pictures)
        await v.page.screenshot({ path: join(pictures, `${app.replaceAll(/\W/g, '-')}-${width}-${labels}.png`) });
    }
    ok(`${width} ${labels}: nothing is wider than its window`, wide.length === 0, wide.join());
    ok(`${width} ${labels}: buttons are big enough`, small.length === 0, small.slice(0, 5).join(' | '));
    ok(`${width} ${labels}: no errors`, v.state.errors.length === 0, v.state.errors.slice(0, 2).join(' | '));
    await v.context.close();
  }
}

if (wants('maker')) {
  const { context, page, state, open, saved, win, booklet, button } = await visit(
    { ...DESKTOP, permissions: ['clipboard-read', 'clipboard-write'] },
    (s) => {
      delete s.desk.seen;
      s.owned['helena-b-rank-idol'] = 5;
      s.owned['valze-dominant-santa'] = 5;
    },
  );
  // ---- after an update ----
  await open('/');
  await booklet("What's new").waitFor();
  await booklet("What's new").getByRole('link', { name: 'Make a team' }).click();
  const maker = win('Team maker');
  await maker.waitFor();
  await saved();
  ok('the news opens by itself, and leads somewhere', state.save.desk.seen === NEWS);
  await open('/');
  await page.waitForTimeout(300);
  ok('and only once', (await booklet("What's new").count()) === 0);

  // ---- the team maker ----
  await open('/maker');
  const list = maker.locator('.made-list');
  const ready = async () => {
    // The search starts a moment after the last wish.
    await page.waitForTimeout(450);
    await maker.locator('.made-list[data-busy="false"]').waitFor({ timeout: 60000 });
  };
  const cast = (i) =>
    list
      .locator('.made')
      .nth(i)
      .locator('[data-costume]')
      .evaluateAll((all) => all.map((e) => e.dataset.costume));
  await ready();
  const first = await cast(0);
  ok('it makes a full team', first.length === 5, first.join());
  ok(
    'only from what he owns',
    first.every((id) => id in state.save.owned),
    first.join(),
  );
  await maker.locator('summary').click();
  await maker.getByRole('searchbox', { name: 'Has to be on it' }).fill('blade');
  await button('Blade (Young Lady)', maker).click();
  await ready();
  ok('whoever has to be on it is', (await cast(0)).includes('blade-young-lady'), (await cast(0)).join());
  await maker.getByRole('searchbox', { name: 'Leave out' }).fill('helena');
  await page.keyboard.press('Enter');
  await ready();
  ok('whoever he leaves out is not', !(await cast(0)).includes('helena-b-rank-idol'), (await cast(0)).join());
  await maker.getByRole('combobox', { name: 'The team works for' }).selectOption('valze-dominant-santa');
  await ready();
  const wanted = await cast(0);
  ok('it works for whom he says', wanted.includes('valze-dominant-santa'), wanted.join());
  await page.reload();
  await ready();
  ok('the wishes are still there after a reload', (await cast(0)).join() === wanted.join());
  const teams = state.save.teams.length;
  await button('Put on my shelf', list.locator('.made').first()).click();
  await saved();
  const made = state.save.teams.at(-1);
  ok(
    'it goes on the shelf as it is shown',
    state.save.teams.length === teams + 1 && made.slots.map((s) => s.unitId).join() === wanted.join(),
    JSON.stringify(made),
  );
  await list.getByText(`On your shelf as ${made.name}`).waitFor();
  ok('and says so', true);
  const promised = await list.locator('.made-head strong').first().innerText();
  await open('/battle');
  const fought = await win('Battle').locator('.total strong').innerText();
  ok('Battle counts the same damage', fought === promised, `${fought}, not ${promised}`);

  // ---- filling a team ----
  await open('/teams');
  const teamsWindow = win('Teams');
  await button('New', teamsWindow).click();
  await button('Make a team for me', teamsWindow).waitFor();
  await teamsWindow.locator('[data-unit="valze-dominant-santa"]').dblclick();
  await saved();
  const [alone] = state.save.teams.at(-1).slots;
  await button('Fill the team', teamsWindow).click();
  await page.locator('.toast', { hasText: 'Damage' }).waitFor({ timeout: 60000 });
  await saved();
  const full = state.save.teams.at(-1).slots;
  const still = full.find((s) => s.unitId === alone.unitId);
  ok('it finds the others', full.length === 5, JSON.stringify(full));
  ok('and whoever was there keeps the place', still.row === alone.row && still.col === alone.col);
  ok('nobody shares a tile', new Set(full.map((s) => `${s.row},${s.col}`)).size === 5, JSON.stringify(full));
  await button('Copy as picture', teamsWindow).click();
  await page.locator('.toast', { hasText: 'copied as a picture' }).waitFor();
  const kinds = await page.evaluate(async () => (await navigator.clipboard.read()).flatMap((i) => i.types));
  ok('a team is copied as a picture', kinds.includes('image/png'), kinds.join());
  await page.keyboard.press('Alt+d');
  await page.locator('.stage').click({ button: 'right' });
  const [file] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('menuitem', { name: 'Save as a picture' }).click(),
  ]);
  ok('or saved as one', file.suggestedFilename() === 'new-team.png', file.suggestedFilename());

  // ---- what would help ----
  await open('/battle');
  const battle = win('Battle');
  await button('Which costume is worth pulling?', battle).click();
  await battle.getByText('New at +0').first().waitFor({ timeout: 60000 });
  ok('it finds costumes worth pulling', true);

  // ---- his own stats ----
  await open('/mine?page=stats');
  const mine = win('My costumes');
  const people = [
    { character: 'Valze', matk: '2,100', atk: 300, critRate: '61.5%', critDamage: 330, propertyDamage: 60, hp: 5200 },
    { character: 'Tyrr', atk: 1900 },
  ];
  await mine.getByRole('textbox').fill(`Sure!\n${JSON.stringify({ characters: people })}`);
  await button('Read it', mine).click();
  ok('a guessed name waits for a yes', !(await mine.getByRole('checkbox', { name: 'Use Tyr' }).isChecked()));
  await button('Save 1 character', mine).click();
  await saved();
  const { stats } = state.save;
  ok(
    'the stats are saved',
    stats.valze?.attack === 2100 && stats.valze.critRate === 61.5 && stats.tyr === undefined,
    JSON.stringify(stats),
  );

  // ---- new pictures ----
  let answers = ['busy', 'new'];
  await page.route('**/api/pictures', (route) => route.fulfill({ json: { state: answers.shift(), portraits: 2 } }));
  await open('/settings');
  const settings = win('Settings');
  await button('Get new pictures', settings).click();
  await settings.getByText('2 new costumes.').waitFor();
  ok(
    'it waits until the pictures are there',
    answers.length === 0 && (await button('Show them', settings).isVisible()),
  );
  answers = [];
  ok('no errors', state.errors.length === 0, state.errors.slice(0, 3).join(' | '));
  await context.close();
}

if (wants('touch')) {
  const v = await visit({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  await v.open('/teams');
  await v.page.locator('[data-unit="darian-prophetic-dream"]').tap();
  await v.page.locator('[data-tile="1,1"]').tap();
  const label = await v.page.locator('[data-tile="1,1"]').getAttribute('aria-label');
  ok('a tap picks up, a tap puts down', label.includes('Darian'), label);
  await v.context.close();
}

if (wants('3d')) {
  const v = await visit({ viewport: { width: 1280, height: 800 } }, (s) => {
    s.desk.scene = 'calm';
  });
  await v.open('/');
  await v.page.locator('canvas.backdrop.ready').waitFor({ timeout: 30000 });
  await v.page.waitForTimeout(2500);
  if (pictures) await v.page.screenshot({ path: join(pictures, 'home-3d.png') });
  ok('the 3D home draws', await v.page.locator('canvas.backdrop').evaluate((canvas) => canvas.width > 300));
  await v.page.keyboard.press('ArrowRight');
  await v.page.waitForTimeout(1500);
  await v.open('/gallery?card=valze-dominant-santa');
  await v.button('Next card').click();
  await v.page.waitForTimeout(1500);
  ok('the 3D gallery steps', !v.page.url().includes('valze-dominant-santa'), v.page.url());
  await v.open('/battle');
  await v.button('Play').click();
  await v.page
    .locator('.arena-tools')
    .getByText(/^Turn 1: /)
    .waitFor({ timeout: 30000 });
  ok('the 3D battle plays', true);
  ok('no errors in 3D', v.state.errors.length === 0, v.state.errors.slice(0, 2).join(' | '));
  await v.context.close();
}

await browser.close();
ok('the real save file is untouched', (await realSave()) === before);
console.log(failed === 0 ? '\nEverything works.' : `\n${failed} failed.`);
process.exit(failed === 0 ? 0 : 1);
