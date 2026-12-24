import { z } from 'zod';
import * as store from './browser-store.ts';
import { isWeb } from './edition.ts';
import { anySaveSchema, startSchema, type Save, type Start } from './save.ts';

const daysSchema = z.array(z.string().regex(/^\d{4}-\d\d-\d\d$/)).max(400);
const NO_PICTURES: Start['pictures'] = {
  portrait: [],
  outfit: [],
  gear: [],
  element: [],
  place: [],
  buff: [],
  emblem: [],
};

/** Everything the page needs to open. Throws when teamdex is not running or its save cannot be read. */
export async function loadStart(): Promise<Start> {
  if (isWeb) return { save: await store.readNow(), pictures: NO_PICTURES };
  const answer = await fetch('/api/start');
  if (!answer.ok) throw new Error('Your save file could not be read.');
  return startSchema.parse(await answer.json());
}

/** The days there is a backup of, newest first. */
export async function loadDays(): Promise<string[]> {
  if (isWeb) return store.days();
  const answer = await fetch('/api/backups');
  return answer.ok ? daysSchema.parse(await answer.json()) : [];
}
/** The save as that day began. */
export async function loadDay(day: string): Promise<Save> {
  if (isWeb) {
    const old = await store.readDay(day);
    if (!old) throw new Error('That day is gone.');
    return old;
  }
  const answer = await fetch(`/api/backups/${day}`);
  if (!answer.ok) throw new Error('That day could not be read.');
  return anySaveSchema.parse(await answer.json());
}

const gotSchema = z.discriminatedUnion('state', [
  z.object({ state: z.literal('busy') }),
  z.object({ state: z.enum(['new', 'same']), portraits: z.number() }),
  z.object({ state: z.literal('failed'), why: z.enum(['no-git', 'no-copy', 'git']), said: z.string().optional() }),
]);
export type Got = Exclude<z.infer<typeof gotSchema>, { state: 'busy' }>;

/** Has teamdex bring the picture folder up to date. That can take minutes, so it asks until there is an answer. */
export async function getPictures(): Promise<Got> {
  for (;;) {
    const answer = await fetch('/api/pictures', { method: 'PUT', headers: { 'content-type': 'application/json' } });
    if (!answer.ok) throw new Error('teamdex did not answer.');
    const got = gotSchema.parse(await answer.json());
    if (got.state !== 'busy') return got;
  }
}

const twoDigits = (n: number) => String(n).padStart(2, '0');
const dayOf = (d: Date) => `${d.getFullYear()}-${twoDigits(d.getMonth() + 1)}-${twoDigits(d.getDate())}`;

/** `leaving` lets the request finish while the page closes. */
export async function sendSave(save: Save, leaving = false): Promise<boolean> {
  if (isWeb) {
    await store.write(save, dayOf(new Date()));
    return true;
  }
  const body = JSON.stringify(save);
  const answer = await fetch('/api/save', {
    method: 'PUT',
    headers: { 'content-type': 'application/json' },
    body,
    // Browsers refuse to keep more than 64 KB going for a page that is gone.
    keepalive: leaving && body.length < 60_000,
  });
  return answer.ok;
}
