import { startSchema, type Save, type Start } from './save.ts';

/** Everything the page needs to open. Throws when teamdex is not running or its save file cannot be read. */
export async function loadStart(): Promise<Start> {
  const answer = await fetch('/api/start');
  if (!answer.ok) throw new Error('Your save file could not be read.');
  return startSchema.parse(await answer.json());
}

/** `leaving` lets the request finish while the page closes. */
export async function sendSave(save: Save, leaving = false): Promise<boolean> {
  const answer = await fetch('/api/save', {
    method: 'PUT',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(save),
    keepalive: leaving,
  });
  return answer.ok;
}
