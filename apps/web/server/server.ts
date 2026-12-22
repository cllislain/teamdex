import { createReadStream } from 'node:fs';
import { readdir } from 'node:fs/promises';
import { createServer, type IncomingMessage, type RequestListener, type Server, type ServerResponse } from 'node:http';
import { extname, join } from 'node:path';
import { gameIdOfPortrait } from '@teamdex/game-brown-dust-2';
import { saveSchema, type Start } from '../src/save.ts';
import { readSave, writeSave } from './save-file.ts';

export interface Folders {
  /** The built page. */
  readonly client: string;
  /** The game's portraits. Only ever read. */
  readonly portraits: string;
  readonly saveFile: string;
}

const MAX_BODY = 512 * 1024;
const TYPES: Readonly<Record<string, string>> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
};
const POLICY =
  "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; font-src 'self'; connect-src 'self'; " +
  "base-uri 'none'; form-action 'none'; frame-ancestors 'none'";

/** Game id to file. Read again on every page load, so new pictures show up after a refresh. */
async function findPortraits(folder: string): Promise<Map<string, string>> {
  const files = await readdir(folder).catch(() => []);
  return new Map(
    files.flatMap((file) => {
      const id = gameIdOfPortrait(file);
      return id === null ? [] : [[id, join(folder, file)] as const];
    }),
  );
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

function sendFile(res: ServerResponse, path: string, cache: string): void {
  const stream = createReadStream(path);
  stream.once('error', () => {
    if (!res.headersSent) res.writeHead(404);
    res.end();
  });
  stream.once('open', () => {
    res.writeHead(200, { 'content-type': TYPES[extname(path)] ?? 'application/octet-stream', 'cache-control': cache });
    stream.pipe(res);
  });
}

/** Answers teamdex's requests, from this PC only: other websites cannot use it. */
export function createHandler(folders: Folders): RequestListener {
  let portraits = new Map<string, string>();
  let saving: Promise<unknown> = Promise.resolve();

  async function start(res: ServerResponse): Promise<void> {
    portraits = await findPortraits(folders.portraits);
    const body: Start = { save: await readSave(folders.saveFile), portraits: [...portraits.keys()] };
    sendJson(res, 200, body);
  }

  async function save(req: IncomingMessage, res: ServerResponse): Promise<void> {
    // A page on another site can send a request here, but not with this origin and this content type.
    if (req.headers.origin !== `http://${req.headers.host ?? ''}`) return void res.writeHead(403).end();
    if (req.headers['content-type'] !== 'application/json') return void res.writeHead(415).end();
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
    const write = saving.then(() => writeSave(folders.saveFile, parsed.data));
    saving = write.catch(() => undefined);
    await write;
    res.writeHead(204).end();
  }

  async function handle(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const port = req.socket.localPort ?? 0;
    const names = [`localhost:${port}`, `127.0.0.1:${port}`];
    if (!names.includes(req.headers.host ?? '')) return void res.writeHead(403).end();
    res.setHeader('content-security-policy', POLICY);
    res.setHeader('x-content-type-options', 'nosniff');
    res.setHeader('referrer-policy', 'no-referrer');
    res.setHeader('cross-origin-resource-policy', 'same-origin');

    const path = (req.url ?? '/').split('?')[0] ?? '/';
    if (path === '/api/save' && req.method === 'PUT') return save(req, res);
    if (req.method !== 'GET') return void res.writeHead(405).end();
    if (path === '/api/start') return start(res);

    const asset = /^\/assets\/([\w-]+(?:\.[\w-]+)+)$/.exec(path)?.[1];
    const portrait = portraits.get(/^\/portraits\/(\d{6})\.png$/.exec(path)?.[1] ?? '');
    if (path === '/') sendFile(res, join(folders.client, 'index.html'), 'no-cache');
    else if (asset !== undefined) sendFile(res, join(folders.client, 'assets', asset), 'max-age=31536000, immutable');
    else if (portrait !== undefined) sendFile(res, portrait, 'no-cache');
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

export const createTeamdexServer = (folders: Folders): Server => createServer(createHandler(folders));
