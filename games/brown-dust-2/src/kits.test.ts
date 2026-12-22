import { describe, expect, it } from 'vitest';
import { brownDust2, elementOf, kitsByUnit, roster } from './index.ts';

describe('kits', () => {
  it('only describes costumes in the roster', () => {
    const ids = new Set(roster.map((u) => u.id));
    expect([...kitsByUnit.keys()].filter((id) => !ids.has(id))).toEqual([]);
  });

  it('only uses buff categories the pack knows', () => {
    const known = new Set(brownDust2.buffCategories.map((b) => b.id));
    const used = [...kitsByUnit.values()].flatMap((k) => k.buffs);
    expect(used.filter((b) => !known.has(b))).toEqual([]);
  });

  it('knows some elements and says so when it does not', () => {
    expect(elementOf('Tyr')).toBe('wind');
    expect(elementOf('Nobody')).toBeNull();
  });
});
