import { describe, expect, it } from 'vitest';
import { chanceOf, drawsFor } from './odds.ts';

describe('pull odds', () => {
  it('match the textbook', () => {
    expect(chanceOf(1, 1, 0.03, 0)).toBeCloseTo(0.03);
    expect(chanceOf(1, 100, 0.01, 0)).toBeCloseTo(1 - 0.99 ** 100);
    expect(chanceOf(2, 2, 0.5, 0)).toBeCloseTo(0.25);
    expect(chanceOf(1, 0, 0.5, 0)).toBe(0);
  });
  it('count the guarantee', () => {
    expect(chanceOf(1, 200, 0.001, 200)).toBe(1);
    expect(chanceOf(2, 200, 0, 200)).toBe(0);
    expect(chanceOf(2, 400, 0, 200)).toBe(1);
  });
  it('find how many draws a chance takes', () => {
    expect(drawsFor(0.5, 1, 0.01, 0)).toBe(69);
    expect(drawsFor(1, 1, 0.01, 200)).toBe(200);
    expect(drawsFor(0.5, 1, 0, 0)).toBeNull();
  });
});
