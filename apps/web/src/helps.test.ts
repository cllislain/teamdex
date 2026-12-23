import { describe, expect, it } from 'vitest';
import { pulls, raises } from './helps.ts';
import { emptySave, VALZE } from './save.ts';
import { buildUnits, withLevels } from './units.ts';

const none = { portrait: [], outfit: [], gear: [], element: [], place: [], buff: [], emblem: [] };
const [santa, bleed] = VALZE;
const own = (levels: Readonly<Record<string, number>>) => {
  const save = { ...emptySave(), owned: { ...levels } };
  return { save, units: new Map(withLevels(buildUnits(none), save).map((u) => [u.id, u])) };
};

describe('raises', () => {
  it('names each upgrade that is left, the most useful first', () => {
    const { save, units } = own({ 'helena-b-rank-idol': 0, 'teresse-beachside-angel': 5 });
    const list = raises(santa, units, save, 15);
    // Only his own ones: Helena can go up, both can open potentials.
    expect(list.map((r) => `${r.unit.id} ${r.what}`).toSorted()).toEqual([
      'helena-b-rank-idol level',
      'helena-b-rank-idol potentials',
      'teresse-beachside-angel potentials',
    ]);
    expect(list.map((r) => r.gain)).toEqual(list.map((r) => r.gain).toSorted((a, b) => b - a));
    expect(list.find((r) => r.what === 'level')?.gain).toBeGreaterThan(0);
  });

  it('has nothing to say about an empty team', () => {
    const { save, units } = own({});
    expect(raises({ ...santa, slots: [] }, units, save, 15)).toEqual([]);
  });
});

describe('pulls', () => {
  it('finds who is missing, and never offers what he has', () => {
    const { save, units } = own(Object.fromEntries(bleed.slots.map((s) => [s.unitId, 5])));
    const list = pulls(bleed, units, save, 15);
    expect(list.length).toBeGreaterThan(0);
    expect(list.every((p) => !p.unit.mine && p.gain > 0.01)).toBe(true);
    expect(list.every((p) => bleed.slots.some((s) => s.unitId === p.out.id))).toBe(true);
    // Another costume of someone on the team can only take her own place.
    for (const p of list) {
      const twin = bleed.slots.map((s) => units.get(s.unitId)).find((u) => u?.character === p.unit.character);
      if (twin) expect(p.out.id).toBe(twin.id);
    }
  });
});
