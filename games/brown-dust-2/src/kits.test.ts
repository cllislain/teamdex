import { describe, expect, it } from 'vitest';
import { attributesOf, brownDust2, charactersWithAttributes, kitsByUnit, numbersOf, roster } from './index.ts';

describe('kits', () => {
  it('only describes costumes in the roster, with buffs the pack knows', () => {
    const ids = new Set(roster.map((u) => u.id));
    const buffs = new Set(brownDust2.buffCategories.map((b) => b.id));
    expect([...kitsByUnit.keys()].filter((id) => !ids.has(id))).toEqual([]);
    expect([...kitsByUnit.values()].flatMap((k) => k.buffs).filter((b) => !buffs.has(b))).toEqual([]);
  });
});

describe('attributes', () => {
  it('covers every character, and nobody else', () => {
    expect([...charactersWithAttributes].sort()).toEqual([...new Set(roster.map((u) => u.character))].sort());
  });

  it('has the number of characters per element that other databases list', () => {
    const count = (element: string) =>
      charactersWithAttributes.filter((c) => attributesOf(c)?.element === element).length;
    expect(['fire', 'water', 'wind', 'light', 'dark'].map(count)).toEqual([16, 17, 20, 18, 17]);
  });

  it('knows SP for nearly every 5 star costume, and it never rises with the level', () => {
    const five = roster.filter((u) => u.stars === 5);
    const missing = five.filter((u) => numbersOf(u.gameId) === null).map((u) => u.id);
    expect(missing).toEqual(['sacred-justia-pure-santa', 'mamonir-miracle-santa', 'valze-dominant-santa']);
    const rises = five.filter((u) => numbersOf(u.gameId)?.sp.some((v, i, all) => i > 0 && v > (all[i - 1] ?? 0)));
    // The Sword Maiden's row dips at +3 and comes back; her source has it that way.
    expect(rises.map((u) => u.id)).toEqual(['sword-maiden-supreme-god-archbishop']);
  });

  it('agrees with the costs checked by hand', () => {
    const sp = (id: string, level: number) => numbersOf(roster.find((u) => u.id === id)?.gameId)?.sp[level];
    expect(sp('tyr-starlight-guardian', 1)).toBe(5);
    expect(sp('helena-b-rank-idol', 3)).toBe(2);
    expect(sp('diana-adventurer-of-the-unknown', 0)).toBe(3);
  });
});
