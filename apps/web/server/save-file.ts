import { copyFile, readFile, rename, writeFile } from 'node:fs/promises';
import { anySaveSchema, type Save } from '../src/save.ts';

const isMissing = (error: unknown): boolean => error instanceof Error && 'code' in error && error.code === 'ENOENT';

/** Reads the save file. Null when there is none yet; throws when there is one but it cannot be trusted. */
export async function readSave(path: string): Promise<Save | null> {
  let text: string;
  try {
    text = await readFile(path, 'utf8');
  } catch (error) {
    if (isMissing(error)) return null;
    throw error;
  }
  return anySaveSchema.parse(JSON.parse(text));
}

/**
 * Writes the save file in one step, so a crash halfway never leaves a broken one, and keeps the version before it as
 * `.bak`. Refuses to replace a file it cannot read, because that file may still be rescued by hand.
 */
export async function writeSave(path: string, save: Save): Promise<void> {
  if ((await readSave(path)) !== null) await copyFile(path, `${path}.bak`);
  // On the disk for real before it takes the old one's place, and readable by this user only.
  await writeFile(`${path}.tmp`, `${JSON.stringify(save, null, 2)}\n`, { flush: true, mode: 0o600 });
  await rename(`${path}.tmp`, path);
}
