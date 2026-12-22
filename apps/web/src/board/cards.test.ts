import { describe, expect, it } from 'vitest';
import { initials } from './cards.ts';

describe('initials', () => {
  it.each([
    ['Adventurer of the Unknown', 'AU'],
    ['B-Rank Idol', 'BR'],
    ['Apostle', 'A'],
    ['the', ''],
  ])('%s gives "%s"', (costume, expected) => {
    expect(initials(costume)).toBe(expected);
  });
});
