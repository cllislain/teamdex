import { copyFile, constants, mkdir, readdir, rm } from 'node:fs/promises';
import { dirname, join } from 'node:path';

const NAME = /^(\d{4}-\d\d-\d\d)\.json$/;
/** Days kept. One is about 10 KB. */
export const KEPT = 60;

/** Where the days are, beside the save file. */
export const backupsOf = (saveFile: string): string => join(dirname(saveFile), 'teamdex-backups');

/** The days there is a backup of, newest first. */
export async function listBackups(folder: string): Promise<string[]> {
  const files = await readdir(folder, { withFileTypes: true }).catch(() => []);
  const days = files.flatMap((f) => (f.isFile() ? (NAME.exec(f.name)?.[1] ?? []) : []));
  return days.toSorted().toReversed();
}

const pad = (n: number) => String(n).padStart(2, '0');
export const dayOf = (now: Date): string => `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;

/** Keeps the save as it was before the first change of the day. Never replaces one, and only ever deletes its own oldest. */
export async function keepDay(saveFile: string, folder: string, now = new Date()): Promise<void> {
  const day = dayOf(now);
  const days = await listBackups(folder);
  if (days.includes(day)) return;
  await mkdir(folder, { recursive: true });
  await copyFile(saveFile, join(folder, `${day}.json`), constants.COPYFILE_EXCL);
  await Promise.all([day, ...days].slice(KEPT).map((old) => rm(join(folder, `${old}.json`), { force: true })));
}
