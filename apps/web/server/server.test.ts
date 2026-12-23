import { once } from 'node:events';
import { mkdtemp, mkdir, readdir, readFile, readlink, rm, symlink, writeFile } from 'node:fs/promises';
import { request, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PICTURE_SETS } from '@teamdex/game-brown-dust-2';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { emptySave, startSchema } from '../src/save.ts';
import { backupsOf, dayOf, keepDay, KEPT, listBackups } from './backups.ts';
import { createTeamdexServer } from './server.ts';

let dir: string;
let server: Server;
let port: number;
let saveFile: string;
let portraits: string;
/** How often it looked for new pictures. */
let asked: number;

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'teamdex-'));
  saveFile = join(dir, 'save.json');
  await mkdir(join(dir, 'client', 'assets'), { recursive: true });
  portraits = join(dir, 'files', PICTURE_SETS.portrait.folder);
  await mkdir(portraits, { recursive: true });
  await writeFile(join(dir, 'client', 'index.html'), '<title>teamdex</title>');
  await writeFile(join(dir, 'client', 'assets', 'app-1.js'), 'run()');
  await writeFile(join(portraits, 'illust_inven_char000101_1.png'), 'picture');
  await writeFile(join(portraits, 'illust_inven_char000296_174.png'), 'skin');
  asked = 0;
  server = createTeamdexServer({ client: join(dir, 'client'), pictures: join(dir, 'files'), saveFile }, async () => {
    asked++;
    await writeFile(join(portraits, `illust_inven_char0003${10 + asked}_1.png`), 'new');
    return { state: 'new' };
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  port = (server.address() as AddressInfo).port;
});

afterEach(async () => {
  server.close();
  await rm(dir, { recursive: true });
});

interface Answer {
  status: number;
  etag: string;
  body: string;
  policy: string;
}

/** node:http instead of fetch, because fetch will not send a made-up Host header or an unclean path. */
function ask(path: string, method = 'GET', headers: Record<string, string> = {}, body = ''): Promise<Answer> {
  return new Promise((resolve, reject) => {
    const req = request({ host: '127.0.0.1', port, path, method, headers }, (res) => {
      let text = '';
      res.setEncoding('utf8');
      res.on('data', (part: string) => (text += part));
      res.on('end', () => {
        const policy = res.headers['content-security-policy'];
        resolve({
          status: res.statusCode ?? 0,
          etag: res.headers.etag ?? '',
          body: text,
          policy: typeof policy === 'string' ? policy : '',
        });
      });
    });
    req.on('error', reject);
    req.end(body);
  });
}
const put = (body: string, headers: Record<string, string> = {}) =>
  ask('/api/save', 'PUT', { origin: `http://127.0.0.1:${port}`, 'content-type': 'application/json', ...headers }, body);

describe('the local server', () => {
  it('serves the page and its files under a strict policy', async () => {
    const page = await ask('/');
    expect(page).toMatchObject({ status: 200, body: '<title>teamdex</title>' });
    expect(page.policy).toContain("default-src 'none'");
    expect(page.policy).not.toContain('unsafe');
    expect(await ask('/assets/app-1.js')).toMatchObject({ status: 200, body: 'run()' });
  });

  it.each(['/characters', '/characters/tyr', '/costumes', '/gear', '/teams', '/files/1b-2c'])(
    'opens the page at %s',
    async (path) => {
      expect((await ask(path)).body).toBe('<title>teamdex</title>');
    },
  );

  it('serves portraits, and finds new ones on the next page load', async () => {
    const start = startSchema.parse(JSON.parse((await ask('/api/start')).body));
    expect(start).toEqual({
      save: null,
      pictures: { portrait: ['000101'], outfit: [], gear: [], element: [], place: [], buff: [], emblem: [] },
    });
    expect(await ask('/pictures/portrait/000101.png')).toMatchObject({ status: 200, body: 'picture' });
    expect((await ask('/pictures/portrait/000296.png')).status).toBe(404);

    await writeFile(join(portraits, 'illust_inven_char000102_2.png'), 'new');
    await ask('/api/start');
    expect(await ask('/pictures/portrait/000102.png')).toMatchObject({ status: 200, body: 'new' });
  });

  it('serves places and signs from their own folders', async () => {
    const files = { place: 'bg_idcard_bg_background_1010.png', buff: 'bufficon_12.png', emblem: 'bufficon_2004_l.png' };
    for (const [set, name] of Object.entries(files)) {
      const folder = join(dir, 'files', PICTURE_SETS[set as keyof typeof files].folder);
      await mkdir(folder, { recursive: true });
      await writeFile(join(folder, name), set);
    }
    const start = startSchema.parse(JSON.parse((await ask('/api/start')).body));
    expect(start.pictures).toMatchObject({ place: ['1010'], buff: ['12'], emblem: ['2004'] });
    expect((await ask('/pictures/place/1010.png')).body).toBe('place');
    expect((await ask('/pictures/emblem/2004.png')).body).toBe('emblem');
  });

  it('works without a portrait folder', async () => {
    await rm(portraits, { recursive: true });
    expect(startSchema.parse(JSON.parse((await ask('/api/start')).body)).pictures.portrait).toEqual([]);
  });

  it.each([
    '/../save.json',
    '/assets/../../save.json',
    '/assets/..%2f..%2fsave.json',
    '/save.json',
    '/pictures/portrait/x.png',
    '/pictures/other/000101.png',
    '/characters/../save.json',
  ])('gives nothing away for %s', async (path) => {
    await put(JSON.stringify(emptySave()));
    expect((await ask(path)).status).toBe(404);
  });

  it('sends a picture once, and again only when it changed', async () => {
    const path = '/pictures/portrait/000101.png';
    const { etag } = await ask(path);
    expect(await ask(path, 'GET', { 'if-none-match': etag })).toMatchObject({ status: 304, body: '' });
    await writeFile(join(portraits, 'illust_inven_char000101_1.png'), 'a new picture');
    expect(await ask(path, 'GET', { 'if-none-match': etag })).toMatchObject({ status: 200, body: 'a new picture' });
  });

  it.each(['cross-site', 'same-site'])('lets a %s page link here, but not use what is behind it', async (from) => {
    const headers = { 'sec-fetch-site': from };
    expect((await ask('/teams', 'GET', headers)).status).toBe(200);
    for (const path of ['/api/start', '/pictures/portrait/000101.png', '/assets/app-1.js'])
      expect((await ask(path, 'GET', headers)).status).toBe(403);
    expect((await put(JSON.stringify(emptySave()), headers)).status).toBe(403);
    expect((await ask('/api/start', 'GET', { 'sec-fetch-site': 'same-origin' })).status).toBe(200);
  });

  // Making links needs extra rights on Windows, so this one runs elsewhere.
  it.skipIf(process.platform === 'win32')('does not follow links in the picture folder', async () => {
    await writeFile(join(dir, 'secret.txt'), 'secret');
    await symlink(join(dir, 'secret.txt'), join(portraits, 'illust_inven_char000103_3.png'));
    expect((await ask('/pictures/portrait/000103.png')).status).toBe(404);
  });

  it('closes pictures nobody waited for', async () => {
    await writeFile(join(portraits, 'illust_inven_char000104_4.png'), Buffer.alloc(8_000_000));
    await ask('/api/start');
    const path = '/pictures/portrait/000104.png';
    for (let i = 0; i < 40; i++) {
      await new Promise<void>((done) => {
        const req = request({ host: '127.0.0.1', port, path }, (res) => {
          res.once('data', () => {
            res.destroy();
            done();
          });
        });
        req.end();
      });
    }
    await new Promise((resolve) => setTimeout(resolve, 200));
    const open = process.platform === 'linux' ? await readdir('/proc/self/fd') : [];
    const names = await Promise.all(open.map((fd) => readlink(`/proc/self/fd/${fd}`).catch(() => '')));
    expect(names.filter((n) => n.includes('000104'))).toEqual([]);
  });

  it('refuses other host names, so another website cannot reach it', async () => {
    expect((await ask('/', 'GET', { host: 'evil.example' })).status).toBe(403);
  });

  it('saves, reads back, and keeps the version before', async () => {
    const first = emptySave();
    const second = { ...first, theme: 'light' as const };
    expect((await put(JSON.stringify(first))).status).toBe(204);
    expect((await put(JSON.stringify(second))).status).toBe(204);
    expect(startSchema.parse(JSON.parse((await ask('/api/start')).body)).save).toEqual(second);
    expect(JSON.parse(await readFile(`${saveFile}.bak`, 'utf8'))).toEqual(first);
  });

  it('keeps one backup a day, from before the first change, and gives it back', async () => {
    const first = { ...emptySave(), theme: 'dark' as const };
    await put(JSON.stringify(first));
    expect(JSON.parse((await ask('/api/backups')).body)).toEqual([]);
    await put(JSON.stringify({ ...first, theme: 'light' }));
    await put(JSON.stringify({ ...first, theme: null }));
    const days = JSON.parse((await ask('/api/backups')).body) as string[];
    expect(days).toEqual([dayOf(new Date())]);
    expect(JSON.parse((await ask(`/api/backups/${days[0] ?? ''}`)).body)).toEqual(first);
    for (const path of ['/api/backups/2001-01-01', '/api/backups/../save', '/api/backups/2001-01-01.json'])
      expect((await ask(path)).status).toBe(404);
  });

  it('forgets the oldest backups, and nothing else in that folder', async () => {
    await writeFile(saveFile, 'x');
    const folder = backupsOf(saveFile);
    for (let i = 0; i < KEPT + 3; i++) await keepDay(saveFile, folder, new Date(2026, 0, 1 + i));
    await writeFile(join(folder, 'mine.txt'), 'keep');
    await keepDay(saveFile, folder, new Date(2027, 0, 1));
    const days = await listBackups(folder);
    expect([days.length, days[0]]).toEqual([KEPT, '2027-01-01']);
    expect(await readFile(join(folder, 'mine.txt'), 'utf8')).toBe('keep');
  });

  it('gets new pictures when the page asks, once at a time, and for nobody else', async () => {
    const own = { origin: `http://127.0.0.1:${port}`, 'content-type': 'application/json' };
    const get = (headers: Record<string, string>) => ask('/api/pictures', 'PUT', headers);
    expect(await get({ ...own, origin: 'https://example.com' })).toMatchObject({ status: 403 });
    expect(await get({ origin: own.origin })).toMatchObject({ status: 415 });
    expect(await ask('/api/pictures', 'POST', own)).toMatchObject({ status: 405 });
    expect(await ask('/api/pictures')).toMatchObject({ status: 404 });
    expect(asked).toBe(0);
    const both = await Promise.all([get(own), get(own)]);
    expect(both.map((b) => JSON.parse(b.body) as unknown)).toEqual([
      { state: 'new', portraits: 1 },
      { state: 'new', portraits: 1 },
    ]);
    expect(asked).toBe(1);
    expect(await ask('/pictures/portrait/000311.png')).toMatchObject({ status: 200, body: 'new' });
  });

  it('keeps the last of many quick saves', async () => {
    const saves = Array.from({ length: 12 }, (_, i) => ({ ...emptySave(), owned: { [`unit-${i}`]: 0 } }));
    for (const save of saves.slice(0, -1)) void put(JSON.stringify(save));
    await new Promise((resolve) => setTimeout(resolve, 30));
    await put(JSON.stringify(saves.at(-1)));
    expect(JSON.parse(await readFile(saveFile, 'utf8'))).toEqual(saves.at(-1));
  });

  it('refuses a save from another site, of another type, too big, or malformed', async () => {
    const good = JSON.stringify(emptySave());
    expect((await put(good, { origin: 'https://evil.example' })).status).toBe(403);
    expect((await put(good, { 'content-type': 'text/plain' })).status).toBe(415);
    expect((await put(`"${'x'.repeat(9_000_000)}"`)).status).toBe(413);
    expect((await put('{')).status).toBe(400);
    expect((await put('{"version":1}')).status).toBe(400);
    expect(startSchema.parse(JSON.parse((await ask('/api/start')).body)).save).toBeNull();
  });

  it('never replaces a save file it cannot read', async () => {
    await writeFile(saveFile, '{ broken');
    expect((await ask('/api/start')).status).toBe(500);
    expect((await put(JSON.stringify(emptySave()))).status).toBe(500);
    expect(await readFile(saveFile, 'utf8')).toBe('{ broken');
  });
});

describe('an older save file', () => {
  it('is read as the new kind, and kept as it was until something changes', async () => {
    const team = {
      id: 'a',
      name: 'A',
      slots: [{ unitId: 'tyr-starlight-guardian', row: 0, col: 0 }],
      held: [],
    };
    const old = {
      version: 1,
      theme: 'dark',
      owned: ['tyr-starlight-guardian', 'rou-stray-cat'],
      teams: [team],
      currentId: 'a',
    };
    await writeFile(saveFile, JSON.stringify(old));
    const { save } = startSchema.parse(JSON.parse((await ask('/api/start')).body));
    expect(save).toMatchObject({
      version: 3,
      theme: 'dark',
      // Tyr's level is the one her hand-checked numbers were for.
      owned: { 'tyr-starlight-guardian': 1, 'rou-stray-cat': 0 },
      tasks: emptySave().tasks,
    });
    expect(save?.teams[0]).toEqual({ ...team, modeId: 'standard' });
    expect(JSON.parse(await readFile(saveFile, 'utf8'))).toEqual(old);
    await put(JSON.stringify(save));
    expect(JSON.parse(await readFile(`${saveFile}.bak`, 'utf8'))).toEqual(old);
  });
});
