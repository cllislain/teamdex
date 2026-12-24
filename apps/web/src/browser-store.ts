import type { Save } from './save.ts';
import { anySaveSchema } from './save.ts';

/**
 * The save in the visitor's own browser, for the web edition. One record is the save, and one for each day is how that day
 * began, like the backups on the PC. Nothing is ever sent anywhere.
 */
const NAME = 'teamdex';
const NOW = 'now';
const DAY = /^\d{4}-\d\d-\d\d$/;
/** Days, not files: a browser has less room to give. */
const KEPT = 14;

const done = <T>(request: IDBRequest<T>): Promise<T> =>
  new Promise((resolve, reject) => {
    request.onsuccess = () => {
      resolve(request.result);
    };
    request.onerror = () => {
      reject(request.error ?? new Error('The browser refused.'));
    };
  });

let opened: Promise<IDBDatabase> | null = null;
/** The same, for when there is no time left to wait for a promise. */
let ready: IDBDatabase | null = null;
function database(): Promise<IDBDatabase> {
  opened ??= new Promise((resolve, reject) => {
    const request = indexedDB.open(NAME, 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore('saves');
    };
    request.onsuccess = () => {
      ready = request.result;
      resolve(request.result);
    };
    request.onerror = () => {
      // Another try may work, for example after a private window was closed.
      opened = null;
      reject(request.error ?? new Error('The browser refused.'));
    };
  });
  return opened;
}
const saves = async () => (await database()).transaction('saves').objectStore('saves');

/** The save as this page found it, and the days that have a copy, so a change needs to read nothing before it is written. */
let found: unknown;
let copied: ReadonlySet<string> = new Set();

/** Checked like a file, because an older version or something else may have written it. Throws when it cannot be read. */
async function read(key: string): Promise<Save | null> {
  const value: unknown = await done((await saves()).get(key));
  if (key === NOW) found = value;
  return value === undefined ? null : anySaveSchema.parse(value);
}
export async function readNow(): Promise<Save | null> {
  copied = new Set(await days());
  return read(NOW);
}
export const readDay = (day: string): Promise<Save | null> => read(day);

/** Newest first. */
export async function days(): Promise<string[]> {
  const keys = await done((await saves()).getAllKeys());
  return keys
    .filter((k): k is string => typeof k === 'string' && DAY.test(k))
    .sort()
    .reverse();
}

/**
 * Writes the save, and on the first change of a day also what was there before it. Everything is handed over at once and the
 * browser told to finish by itself, because the page may be gone a moment later.
 */
export async function write(save: Save, today: string): Promise<void> {
  const base = ready ?? (await database());
  const transaction = base.transaction('saves', 'readwrite');
  const store = transaction.objectStore('saves');
  const finished = new Promise<void>((resolve, reject) => {
    transaction.oncomplete = () => {
      resolve();
    };
    transaction.onabort = () => {
      reject(transaction.error ?? new Error('The browser refused.'));
    };
  });
  if (found !== undefined && !copied.has(today)) {
    store.put(found, today);
    for (const day of [...copied]
      .sort()
      .reverse()
      .slice(KEPT - 1))
      store.delete(day);
    copied = new Set([...copied, today]);
  }
  store.put(save, NOW);
  transaction.commit();
  // Tomorrow, on a page that stays open, this is how the day began.
  found = save;
  await finished;
}
