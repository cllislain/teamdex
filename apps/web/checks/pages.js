// Uses the web edition the way a visitor does, from a stand-in for GitHub Pages: plain files under /teamdex, 404.html for the rest.
//   npm run build:site, then npm run check:pages   (needs Chrome; or set CHROME_PATH)
// Add a folder to also get pictures: npm run check:pages -- C:\some\folder
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join, normalize } from 'node:path';
import { chromium } from 'playwright-core';

const SITE = join(import.meta.dirname, '..', 'dist', 'site');
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
};
const server = createServer(async (req, res) => {
  const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  const file = path === '/teamdex/' ? 'index.html' : normalize(path.replace(/^\/teamdex\//, ''));
  const found = path.startsWith('/teamdex/') && (await readFile(join(SITE, file)).catch(() => null));
  res.writeHead(found ? 200 : 404, { 'content-type': found ? (TYPES[extname(file)] ?? 'text/plain') : TYPES['.html'] });
  res.end(found || (await readFile(join(SITE, '404.html'))));
});
await new Promise((ready) => server.listen(0, '127.0.0.1', ready));
const ORIGIN = `http://localhost:${server.address().port}`;
const HOME = `${ORIGIN}/teamdex`;

const pictures = process.argv[2];
const { CHROME_PATH, CHROME_ARGS } = process.env;
const browser = await chromium.launch({
  ...(CHROME_PATH ? { executablePath: CHROME_PATH } : { channel: 'chrome' }),
  args: CHROME_ARGS?.split(' ') ?? [],
});
let failed = 0;
const ok = (name, pass, detail = '') => {
  if (!pass) failed++;
  console.log(`${pass ? 'PASS' : 'FAIL'} ${name}${pass ? '' : ` :: ${detail}`}`);
};
const APPS = [
  'characters',
  'characters/valze',
  'costumes',
  'mine',
  'mine?page=list',
  'mine?page=stats',
  'skills',
  'gear',
  'gallery',
  'guide',
  'teams',
  'maker',
  'lineups',
  'battle',
  'damage',
  'tiers',
  'today',
  'pulls',
  'codes',
  'files',
  'terminal',
  'memory',
  'settings',
  'bin',
];

for (const [width, height] of [
  [1440, 900],
  [390, 844],
]) {
  const isPhone = width < 720;
  const context = await browser.newContext({
    viewport: { width, height },
    hasTouch: isPhone,
    isMobile: isPhone,
    acceptDownloads: true,
  });
  const page = await context.newPage();
  const errors = [];
  const asked = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('request', (r) => asked.push(r.url()));
  const missing = [];
  page.on('response', (r) => r.status() >= 400 && r.request().resourceType() !== 'document' && missing.push(r.url()));
  const shot = (name) => pictures && page.screenshot({ path: join(pictures, `web-${name}-${width}.png`) });
  const saved = async () => {
    await page.waitForTimeout(500);
    if (!isPhone) await page.locator('.status', { hasText: /^Saved$/ }).waitFor();
  };

  await page.goto(`${HOME}/`);
  await page.locator('.console').waitFor();
  await page.waitForTimeout(3000);
  await shot('home');
  ok(`${width}: a first visit opens, without old news`, (await page.locator('.booklet').count()) === 0);

  for (const app of APPS) {
    await page.goto(`${HOME}/${app}`);
    await page.locator('.window .app').first().waitFor();
    await page.waitForTimeout(app === 'maker' || app === 'gallery' || app === 'battle' ? 2500 : 250);
    await shot(app.replaceAll(/\W/g, '-'));
  }
  ok(`${width}: every address works by itself`, new URL(page.url()).pathname === '/teamdex/bin', page.url());

  // ---- a team that stays ----
  await page.goto(`${HOME}/teams`);
  await page.locator('.pool [data-unit="valze-dominant-santa"]').scrollIntoViewIfNeeded();
  await page.locator('.pool [data-unit="valze-dominant-santa"]').dblclick();
  await page.getByText('joins').waitFor();
  await saved();
  await page.reload();
  await page.locator('.window .app').first().waitFor();
  ok(
    `${width}: a team is still there after a reload`,
    await page.locator('.board, .field').getByText('Valze').first().isVisible(),
  );
  const kept = () =>
    page.evaluate(
      () =>
        new Promise((done) => {
          indexedDB.open('teamdex').onsuccess = ({ target }) => {
            const store = target.result.transaction('saves').objectStore('saves');
            store.getAllKeys().onsuccess = (e) => done(e.target.result);
          };
        }),
    );
  // The first change of a day keeps what was there before it.
  await page.locator('.pool [data-unit="helena-b-rank-idol"]').dblclick();
  await saved();
  ok(
    `${width}: only in this browser, with a copy of how the day began`,
    (await kept()).length === 2,
    (await kept()).join(),
  );

  // ---- taking it along ----
  await page.goto(`${HOME}/settings`);
  await shot('settings-open');
  const [copy] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Save a copy' }).click(),
  ]);
  const path = await copy.path();
  const elsewhere = await browser.newContext();
  const other = await elsewhere.newPage();
  await other.goto(`${HOME}/settings`);
  await other.locator('input[type=file]').setInputFiles({
    name: 'copy.json',
    mimeType: 'application/json',
    buffer: await readFile(path),
  });
  await other.getByText('The backup is loaded.').waitFor();
  await other.waitForTimeout(1500);
  await other.goto(`${HOME}/teams`);
  await other.locator('.field').getByText('Valze').first().waitFor();
  ok(`${width}: the copy opens in another browser`, true);
  await elsewhere.close();

  // ---- leaving in a hurry ----
  await page.goto(`${HOME}/teams`);
  await page.locator('.pool [data-unit="granhildr-comeback-idol"]').dblclick();
  await page.getByText('Granhildr joins').waitFor();
  // Without waiting for the save.
  await page.goto(`${HOME}/teams`);
  await page.locator('.field').getByText('Granhildr').first().waitFor();
  ok(`${width}: a change right before leaving is kept`, true);

  // ---- links and Back ----
  await page.goto(`${HOME}/characters`);
  const link = await page.locator('.window a.tile').first().getAttribute('href');
  ok(`${width}: links stay inside the site`, link.startsWith('/teamdex/characters/'), link);

  const outside = asked.filter((url) => !url.startsWith(HOME) && !/^(?:blob|data):/.test(url));
  ok(`${width}: it asks nobody else for anything`, outside.length === 0, outside.slice(0, 3).join());
  ok(`${width}: nothing is missing`, missing.length === 0, missing.slice(0, 3).join());
  // Chrome also reports the status of an address that 404.html answered.
  const real = errors.filter((e) => !e.includes('status of 404'));
  ok(`${width}: no errors`, real.length === 0, real.slice(0, 3).join(' | '));
  await context.close();
}

await browser.close();
server.close();
console.log(failed === 0 ? '\nEverything works.' : `\n${failed} failed.`);
process.exitCode = failed === 0 ? 0 : 1;
