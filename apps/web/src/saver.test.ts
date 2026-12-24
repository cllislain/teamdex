import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { emptySave, type Save } from './save.ts';
import { Saver, type SaveStatus } from './saver.ts';

const version = (name: string): Save => ({ ...emptySave(), notes: { a: name } });

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('Saver', () => {
  it('waits for a pause, then sends only the newest version', async () => {
    const sent: Save[] = [];
    const seen: SaveStatus[] = [];
    const saver = new Saver(
      (s) => Promise.resolve(sent.push(s) > 0),
      (s) => seen.push(s),
    );
    saver.change(version('a'));
    await vi.advanceTimersByTimeAsync(100);
    saver.change(version('b'));
    await vi.advanceTimersByTimeAsync(1000);
    expect(sent).toEqual([version('b')]);
    expect(seen).toEqual(['saving', 'saving', 'saved']);
    expect(saver.unsaved).toBeNull();
  });

  it('sends the first change at once when there is nothing to wait for', async () => {
    const sent: Save[] = [];
    const saver = new Saver(
      (s) => Promise.resolve(sent.push(s) > 0),
      () => undefined,
      0,
    );
    saver.change(version('a'));
    expect(sent).toEqual([version('a')]);
    saver.change(version('b'));
    await vi.advanceTimersByTimeAsync(10);
    expect(sent.at(-1)).toEqual(version('b'));
    expect(saver.unsaved).toBeNull();
  });

  it('sends again what changed while a save was on its way', async () => {
    const sent: Save[] = [];
    const slow = (s: Save) =>
      new Promise<boolean>((done) =>
        setTimeout(() => {
          done(sent.push(s) > 0);
        }, 1000),
      );
    const saver = new Saver(slow, () => undefined);
    saver.change(version('a'));
    await vi.advanceTimersByTimeAsync(400);
    saver.change(version('b'));
    await vi.advanceTimersByTimeAsync(5000);
    expect(sent).toEqual([version('a'), version('b')]);
    expect(saver.unsaved).toBeNull();
  });

  it('says when saving fails, keeps the change, and tries again', async () => {
    let up = false;
    const seen: SaveStatus[] = [];
    const saver = new Saver(
      () => (up ? Promise.resolve(true) : Promise.reject(new Error('down'))),
      (s) => seen.push(s),
    );
    saver.change(version('a'));
    await vi.advanceTimersByTimeAsync(400);
    expect(seen.at(-1)).toBe('failed');
    expect(saver.unsaved).toEqual(version('a'));
    up = true;
    await vi.advanceTimersByTimeAsync(3100);
    expect(seen.at(-1)).toBe('saved');
  });
});
