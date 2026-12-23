import { expect, it } from 'vitest';
import { Keep } from './keep.ts';

it('makes a thing once, and lets go of what was not used the longest', () => {
  const made: string[] = [];
  const dropped: string[] = [];
  const keep = new Keep(
    2,
    (key) => {
      made.push(key);
      return key.toUpperCase();
    },
    (value) => dropped.push(value),
  );
  expect([keep.get('a'), keep.get('b'), keep.get('a'), keep.get('c'), keep.get('a')]).toEqual([
    'A',
    'B',
    'A',
    'C',
    'A',
  ]);
  expect([made, dropped]).toEqual([['a', 'b', 'c'], ['B']]);
  keep.clear();
  expect(dropped).toEqual(['B', 'C', 'A']);
});
