import { once } from 'node:events';
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { request, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { emptySave, startSchema } from '../src/save.ts';
import { createTeamdexServer } from './server.ts';

let dir: string;
let server: Server;
let port: number;
let saveFile: string;

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'teamdex-'));
  saveFile = join(dir, 'save.json');
  await mkdir(join(dir, 'client', 'assets'), { recursive: true });
  await mkdir(join(dir, 'portraits'));
  await writeFile(join(dir, 'client', 'index.html'), '<title>teamdex</title>');
  await writeFile(join(dir, 'client', 'assets', 'app-1.js'), 'run()');
  await writeFile(join(dir, 'portraits', 'illust_inven_char000101_1.png'), 'picture');
  await writeFile(join(dir, 'portraits', 'illust_inven_char000296_174.png'), 'skin');
  server = createTeamdexServer({ client: join(dir, 'client'), portraits: join(dir, 'portraits'), saveFile });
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
        resolve({ status: res.statusCode ?? 0, body: text, policy: typeof policy === 'string' ? policy : '' });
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

  it('serves portraits, and finds new ones on the next page load', async () => {
    const start = startSchema.parse(JSON.parse((await ask('/api/start')).body));
    expect(start).toEqual({ save: null, portraits: ['000101'] });
    expect(await ask('/portraits/000101.png')).toMatchObject({ status: 200, body: 'picture' });
    expect((await ask('/portraits/000296.png')).status).toBe(404);

    await writeFile(join(dir, 'portraits', 'illust_inven_char000102_2.png'), 'new');
    await ask('/api/start');
    expect(await ask('/portraits/000102.png')).toMatchObject({ status: 200, body: 'new' });
  });

  it('works without a portrait folder', async () => {
    await rm(join(dir, 'portraits'), { recursive: true });
    expect(startSchema.parse(JSON.parse((await ask('/api/start')).body)).portraits).toEqual([]);
  });

  it.each([
    '/../save.json',
    '/assets/../../save.json',
    '/assets/..%2f..%2fsave.json',
    '/save.json',
    '/portraits/x.png',
  ])('gives nothing away for %s', async (path) => {
    await put(JSON.stringify(emptySave()));
    expect((await ask(path)).status).toBe(404);
  });

  it('refuses other host names, so another website cannot reach it', async () => {
    expect((await ask('/', 'GET', { host: 'evil.example' })).status).toBe(403);
  });

  it('saves, reads back, and keeps the version before', async () => {
    const first = emptySave();
    const second = { ...first, theme: 'dark' as const };
    expect((await put(JSON.stringify(first))).status).toBe(204);
    expect((await put(JSON.stringify(second))).status).toBe(204);
    expect(startSchema.parse(JSON.parse((await ask('/api/start')).body)).save).toEqual(second);
    expect(JSON.parse(await readFile(`${saveFile}.bak`, 'utf8'))).toEqual(first);
  });

  it('keeps the last of many quick saves', async () => {
    const saves = Array.from({ length: 12 }, (_, i) => ({ ...emptySave(), owned: [`unit-${i}`] }));
    for (const save of saves.slice(0, -1)) void put(JSON.stringify(save));
    await new Promise((resolve) => setTimeout(resolve, 30));
    await put(JSON.stringify(saves.at(-1)));
    expect(JSON.parse(await readFile(saveFile, 'utf8'))).toEqual(saves.at(-1));
  });

  it('refuses a save from another site, of another type, too big, or malformed', async () => {
    const good = JSON.stringify(emptySave());
    expect((await put(good, { origin: 'https://evil.example' })).status).toBe(403);
    expect((await put(good, { 'content-type': 'text/plain' })).status).toBe(415);
    expect((await put(`"${'x'.repeat(600_000)}"`)).status).toBe(413);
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
