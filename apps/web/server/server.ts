import { open, readdir } from 'node:fs/promises';
import { createServer, type IncomingMessage, type RequestListener, type Server, type ServerResponse } from 'node:http';
import { extname, join } from 'node:path';
import { pipeline } from 'node:stream/promises';
import { PICTURE_SETS, pictureSets, type PictureSet } from '@teamdex/game-brown-dust-2';
import { saveSchema, type Start } from '../src/save.ts';
import { backupsOf, keepDay, listBackups } from './backups.ts';
import { getPictures, type Got } from './get-pictures.ts';
import { readSave, writeSave } from './save-file.ts';

export interface Folders {
  /** The built page. */
  readonly client: string;
  /** A copy of the game's picture files. Only ever read. */
  readonly pictures: string;
  readonly saveFile: string;
}

/** A page waits this long for an answer, and then asks again. */
const PATIENCE = 20_000;
const MAX_BODY = 8 * 1024 * 1024;
const TYPES: Readonly<Record<string, string>> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
};
/** Every address the page itself answers. */
const PAGE = /^\/(?:(?!(?:api|assets|pictures)(?:\/|$))[a-z]+(?:\/[a-z0-9-]+)?)?$/;
const POLICY =
  "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; font-src 'self'; connect-src 'self'; " +
  "base-uri 'none'; form-action 'none'; frame-ancestors 'none'; require-trusted-types-for 'script'; trusted-types 'none'";
const HEADERS = {
  'content-security-policy': POLICY,
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'no-referrer',
  'cross-origin-resource-policy': 'same-origin',
  'cross-origin-opener-policy': 'same-origin',
  'permissions-policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), serial=(), hid=()',
} as const;

type Pictures = Readonly<Record<PictureSet, ReadonlyMap<string, string>>>;

/** For each picture set, id to file. Read again on every page load, so new pictures show up after a refresh. */
async function findPictures(root: string): Promise<Pictures> {
  const sets = await Promise.all(
    pictureSets.map(async (set) => {
      const { folder, idOf } = PICTURE_SETS[set];
      const files = await readdir(join(root, folder), { withFileTypes: true }).catch(() => []);
      // Only real files: a link in a downloaded folder could point at anything on this PC.
      const names = files.flatMap((f) => (f.isFile() ? [f.name] : []));
      const byId = names.flatMap((file) => {
        const id = idOf(file);
        return id === null ? [] : [[id, join(root, folder, file)] as const];
      });
      return [set, new Map(byId)] as const;
    }),
  );
  return Object.fromEntries(sets) as unknown as Pictures;
}

async function readBody(req: IncomingMessage): Promise<string | null> {
  const parts: Buffer[] = [];
  let size = 0;
  for await (const part of req as AsyncIterable<Buffer>) {
    size += part.length;
    if (size > MAX_BODY) return null;
    parts.push(part);
  }
  return Buffer.concat(parts).toString('utf8');
}

function sendJson(res: ServerResponse, status: number, body: unknown): void {
  res.writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store' });
  res.end(JSON.stringify(body));
}

/** Sends a file, or only says that the browser still has the right one. */
async function sendFile(req: IncomingMessage, res: ServerResponse, path: string, cache: string): Promise<void> {
  const file = await open(path).catch(() => null);
  if (!file) return void res.writeHead(404).end();
  try {
    const { size, mtimeMs } = await file.stat();
    const etag = `"${size.toString(36)}-${Math.round(mtimeMs).toString(36)}"`;
    res.setHeader('etag', etag);
    res.setHeader('cache-control', cache);
    if (req.headers['if-none-match'] === etag) return void res.writeHead(304).end();
    res.writeHead(200, { 'content-type': TYPES[extname(path)] ?? 'application/octet-stream', 'content-length': size });
    // Unlike pipe(), this also closes the file when the browser goes away halfway.
    await pipeline(file.createReadStream({ autoClose: false }), res).catch(() => undefined);
  } finally {
    await file.close();
  }
}

/** Answers teamdex's requests, from this PC only: other websites cannot use it. */
export function createHandler(folders: Folders, get = getPictures): RequestListener {
  let pictures: Pictures | null = null;
  let saving: Promise<unknown> = Promise.resolve();
  const backups = backupsOf(folders.saveFile);
  let getting: Promise<Got & { readonly portraits: number }> | null = null;

  async function start(res: ServerResponse): Promise<void> {
    const found = await findPictures(folders.pictures);
    pictures = found;
    const ids = Object.fromEntries(pictureSets.map((set) => [set, [...found[set].keys()]]));
    const body = {
      save: await readSave(folders.saveFile),
      pictures: ids as unknown as Start['pictures'],
    } satisfies Start;
    sendJson(res, 200, body);
  }

  /** Only the page itself can ask for a change: another site can send a request here, but not with this origin and type. */
  function refused(req: IncomingMessage, res: ServerResponse): boolean {
    const status =
      req.headers.origin !== `http://${req.headers.host ?? ''}`
        ? 403
        : req.headers['content-type'] !== 'application/json'
          ? 415
          : null;
    if (status !== null) res.writeHead(status).end();
    return status !== null;
  }

  /** Looks for new pictures, once at a time, however often the page asks. */
  async function update(res: ServerResponse): Promise<void> {
    getting ??= (async () => {
      const before = (await findPictures(folders.pictures)).portrait;
      const got = await get(folders.pictures);
      pictures = null;
      const now = (await findPictures(folders.pictures)).portrait;
      return { ...got, portraits: [...now.keys()].filter((id) => !before.has(id)).length };
    })();
    const got = await Promise.race([getting, new Promise<null>((r) => setTimeout(r, PATIENCE, null).unref())]);
    if (got) getting = null;
    sendJson(res, 200, got ?? { state: 'busy' });
  }

  async function save(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const text = await readBody(req);
    if (text === null) return void res.writeHead(413, { connection: 'close' }).end();
    let body: unknown;
    try {
      body = JSON.parse(text);
    } catch {
      return void res.writeHead(400).end();
    }
    const parsed = saveSchema.safeParse(body);
    if (!parsed.success) return void res.writeHead(400).end();
    // One write at a time, in the order they came.
    const write = saving.then(async () => {
      // A backup is a bonus: a full disk, or no save to keep yet, must not stop saving.
      await keepDay(folders.saveFile, backups).catch(() => undefined);
      await writeSave(folders.saveFile, parsed.data);
    });
    saving = write.catch(() => undefined);
    await write;
    res.writeHead(204).end();
  }

  async function handle(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const port = req.socket.localPort ?? 0;
    const names = [`localhost:${port}`, `127.0.0.1:${port}`];
    if (!names.includes(req.headers.host ?? '')) return void res.writeHead(403).end();
    for (const [name, value] of Object.entries(HEADERS)) res.setHeader(name, value);

    const path = (req.url ?? '/').split('?')[0] ?? '/';
    // Browsers say where a request comes from. Another site may link to a page here, but not use what is behind it;
    // that goes for other programs on this PC with a page of their own, too.
    const from = req.headers['sec-fetch-site'];
    const isOutside = from !== undefined && from !== 'same-origin' && from !== 'none';
    if (isOutside && !PAGE.test(path)) return void res.writeHead(403).end();
    if (req.method === 'PUT' && (path === '/api/save' || path === '/api/pictures')) {
      if (refused(req, res)) return;
      return path === '/api/save' ? save(req, res) : update(res);
    }
    if (req.method !== 'GET') return void res.writeHead(405).end();
    if (path === '/api/start') return start(res);
    if (path === '/api/backups') {
      sendJson(res, 200, await listBackups(backups));
      return;
    }
    const day = /^\/api\/backups\/(\d{4}-\d\d-\d\d)$/.exec(path)?.[1];
    if (day !== undefined) {
      const old = (await listBackups(backups)).includes(day) ? await readSave(join(backups, `${day}.json`)) : null;
      if (old) sendJson(res, 200, old);
      else res.writeHead(404).end();
      return;
    }

    const asset = /^\/assets\/([\w-]+(?:\.[\w-]+)+)$/.exec(path)?.[1];
    const [, set, id] = /^\/pictures\/([a-z]+)\/(\d{1,6})\.png$/.exec(path) ?? [];
    if (id !== undefined) pictures ??= await findPictures(folders.pictures);
    const picture = pictureSets.includes(set as PictureSet) ? pictures?.[set as PictureSet].get(id ?? '') : undefined;
    if (PAGE.test(path)) await sendFile(req, res, join(folders.client, 'index.html'), 'no-cache');
    else if (asset !== undefined)
      await sendFile(req, res, join(folders.client, 'assets', asset), 'private, max-age=31536000, immutable');
    else if (picture !== undefined) await sendFile(req, res, picture, 'private, no-cache');
    else res.writeHead(404).end();
  }

  return (req, res) => {
    handle(req, res).catch((error: unknown) => {
      console.error(error instanceof Error ? error.message : error);
      if (res.headersSent) res.destroy();
      else sendJson(res, 500, { error: 'teamdex could not read or write its save file.' });
    });
  };
}

export const createTeamdexServer = (folders: Folders, get = getPictures): Server =>
  createServer({ requestTimeout: 30_000, headersTimeout: 10_000 }, createHandler(folders, get));
