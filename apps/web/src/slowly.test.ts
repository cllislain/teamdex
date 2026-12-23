import { describe, expect, it } from 'vitest';
import { runSlowly } from './slowly.ts';

function* count(to: number): Generator<number, string> {
  for (let i = 0; i < to; i++) {
    const end = performance.now() + 4;
    while (performance.now() < end);
    yield i / to;
  }
  return 'done';
}

describe('slow work', () => {
  it('finishes, saying how far it is on the way', async () => {
    const said: number[] = [];
    const end = await runSlowly(count(12), (n) => said.push(n), new AbortController().signal);
    expect(end).toBe('done');
    expect(said.length).toBeGreaterThan(1);
    expect(said).toEqual(said.toSorted((a, b) => a - b));
  });
  it('stops when nobody wants the answer any more', async () => {
    const stop = new AbortController();
    const end = await runSlowly(
      count(50),
      () => {
        stop.abort();
      },
      stop.signal,
    );
    expect(end).toBeNull();
  });
});
