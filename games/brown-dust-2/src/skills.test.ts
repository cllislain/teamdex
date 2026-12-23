import { describe, expect, it } from 'vitest';
import {
  attributesOf,
  brownDust2,
  charactersWithAttributes,
  isGuessed,
  levelNote,
  linesAt,
  lineups,
  numbersOf,
  powerAt,
  roster,
  skillsByUnit,
  type Skill,
  valueAt,
} from './index.ts';

const skill = (id: string): Skill => {
  const found = skillsByUnit.get(id);
  if (!found) throw new Error(`No skill for ${id}`);
  return found;
};

describe('powerAt', () => {
  const only = skillsByUnit.get('michaela-beachside-justice');
  const every = skillsByUnit.get('liberta-dark-saintess');
  if (!only || !every) throw new Error('Both are in the data');

  it('estimates a strength where only +5 is known, and says so', () => {
    expect([0, 3, 5].map((l) => powerAt(only, 350, l))).toEqual([210, 294, 350]);
    expect([0, 5].map((l) => isGuessed(only, l))).toEqual([true, false]);
  });

  it('leaves numbers alone that somebody listed', () => {
    expect(powerAt(every, [35, 35, 50, 50, 65, 85], 3)).toBe(50);
    expect(isGuessed(every, 0)).toBe(false);
  });
});

describe('skills', () => {
  const ids = new Set(roster.map((u) => u.id));

  it('describes every costume but one, and nothing else', () => {
    expect([...skillsByUnit.keys()].filter((id) => !ids.has(id))).toEqual([]);
    expect([...ids].filter((id) => !skillsByUnit.has(id))).toEqual(['wiggle-bomb-in-the-hoodie']);
  });

  it('only names buffs the pack knows', () => {
    const buffs = new Set(brownDust2.buffCategories.map((b) => b.id));
    expect([...skillsByUnit.values()].flatMap((s) => s.gives ?? []).filter((b) => !buffs.has(b))).toEqual([]);
  });

  it('never leaves a marker in a line, at any level', () => {
    for (const s of skillsByUnit.values()) {
      for (let level = 0; level <= 5; level++)
        expect(linesAt(s, level).join(' ')).not.toMatch(/[{}|]|turn\(s\)|undefined/);
    }
  });

  it('shows the numbers of the level that is asked for', () => {
    expect(linesAt(skill('valze-night-of-betrayal'), 0)[3]).toBe('Bleed: 300% M.ATK each turn, 4 turns');
    expect(linesAt(skill('valze-night-of-betrayal'), 5)[3]).toBe('Bleed: 375% M.ATK each turn, 4 turns');
    expect(linesAt(skill('helena-b-rank-idol'), 3)[0]).toBe('Team M.ATK +55%, 4 turns');
    expect(linesAt(skill('tyr-starlight-guardian'), 1)[1]).toBe('Hits for 700% ATK');
  });

  it('says so when a number between two levels is not known', () => {
    const levia = skill('levia-track-and-field-captain');
    expect(linesAt(levia, 0)[0]).toBe('4 hits of 30% M.ATK');
    expect(linesAt(levia, 3)[0]).toBe('4 hits of 30–70% M.ATK');
    expect(levelNote(levia, 3)).toContain('Between +0 and +5');
    expect(levelNote(skill('valze-dominant-santa'), 1)).toBe('Numbers at +5');
  });

  it('reads a value at a level', () => {
    expect(valueAt(7, 3)).toBe(7);
    expect(valueAt([10, 20], 0)).toBe(10);
    expect(valueAt([10, 20], 5)).toBe(20);
    expect(valueAt([1, 2, 3, 4, 5, 6], 2)).toBe(3);
  });
});

describe('lineups', () => {
  it('has a hundred, all made of costumes that exist, never the same character twice', () => {
    expect(lineups).toHaveLength(100);
    const groups = new Map(roster.map((u) => [u.id, u.groupId]));
    for (const { members } of lineups) {
      const who = members.map((m) => groups.get(m.unitId));
      expect(who).not.toContain(undefined);
      expect(new Set(who).size).toBe(5);
    }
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

  it('knows SP for every costume but two, and it never rises with the level', () => {
    const missing = roster.filter((u) => numbersOf(u.gameId) === null).map((u) => u.id);
    expect(missing).toEqual(['wiggle-bomb-fanatic', 'wiggle-bomb-in-the-hoodie']);
    const rises = roster.filter((u) => numbersOf(u.gameId)?.sp.some((v, i, all) => i > 0 && v > (all[i - 1] ?? 0)));
    expect(rises.map((u) => u.id)).toEqual([]);
  });

  it('agrees with the costs checked by hand', () => {
    const sp = (id: string, level: number) => numbersOf(roster.find((u) => u.id === id)?.gameId)?.sp[level];
    expect(sp('tyr-starlight-guardian', 1)).toBe(5);
    expect(sp('helena-b-rank-idol', 3)).toBe(2);
    expect(sp('diana-adventurer-of-the-unknown', 0)).toBe(3);
  });
});
