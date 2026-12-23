import { describe, expect, it } from 'vitest';
import { playTeam } from './fighters.ts';
import { emptySave, saveSchema, newTeam, VALZE } from './save.ts';
import { keepsAlive, makeTeams, type Made, type Wish } from './team-maker.ts';
import { buildUnits } from './units.ts';

const none = { portrait: [], outfit: [], gear: [], element: [], place: [], buff: [], emblem: [] };
const all = buildUnits(none);
const units = new Map(all.map((u) => [u.id, u]));
const save = emptySave();
const [santa] = VALZE;
const valze = units.get('valze-dominant-santa');
if (!valze) throw new Error('Valze is missing');
const wish: Wish = {
  modeId: 'standard',
  size: 5,
  field: { rows: 3, cols: 4 },
  lead: valze,
  fixed: [],
  damage: null,
  safe: true,
};
const make = (over: Partial<Wish> = {}, from = all): readonly Made[] => {
  const run = makeTeams(from, units, save, 15, { ...wish, ...over });
  let last = 0;
  for (let step = run.next(); ; step = run.next()) {
    if (step.done === true) return step.value;
    expect(step.value).toBeGreaterThanOrEqual(last);
    expect(step.value).toBeLessThanOrEqual(1);
    last = step.value;
  }
};
const people = (m: Made) => m.slots.map((s) => units.get(s.unitId));

describe('makeTeams', () => {
  it('builds teams a save takes, with nobody twice and someone who keeps them alive', () => {
    const made = make();
    expect(made.length).toBeGreaterThan(0);
    for (const m of made) {
      const team = { ...newTeam('x', 'x'), slots: m.slots, held: m.held };
      expect(saveSchema.safeParse({ ...save, teams: [team], currentId: 'x' }).success).toBe(true);
      expect(new Set(people(m).map((u) => u?.character)).size).toBe(5);
      expect(new Set(m.slots.map((s) => `${s.row},${s.col}`)).size).toBe(5);
      expect(people(m).some((u) => u && keepsAlive(u))).toBe(true);
      expect(m.slots.some((s) => s.unitId === valze.id)).toBe(true);
      expect(m.total).toBeCloseTo(playTeam(team, units, save, 15).total);
    }
    expect(made.map((m) => m.total)).toEqual(made.map((m) => m.total).toSorted((a, b) => b - a));
  });

  it('beats the meta team around the same attacker when everybody is there', () => {
    expect(make()[0]?.total).toBeGreaterThan(playTeam(santa, units, save, 15).total);
  });

  it('keeps who has to be on it, and fills the bigger board', () => {
    const rou = units.get('rou-red-riding-hood');
    const [best] = make({ fixed: rou ? [rou] : [], size: 7, modeId: 'guild-raid', field: { rows: 5, cols: 5 } });
    expect(best?.slots).toHaveLength(7);
    expect(best?.slots.some((s) => s.unitId === 'rou-red-riding-hood')).toBe(true);
    expect(new Set(best?.slots.map((s) => `${s.row},${s.col}`)).size).toBe(7);
  });

  it('looks for someone to work for by itself, one team for each, of the wanted kind', () => {
    const made = make({ lead: null, damage: 'physical' });
    expect(new Set(made.map((m) => m.lead.id)).size).toBe(made.length);
    expect(made.every((m) => m.lead.attributes?.damage === 'physical')).toBe(true);
  });

  it('makes a smaller team when he has too few, and none without an attacker', () => {
    const helena = units.get('helena-b-rank-idol');
    const [small] = make({}, helena ? [helena] : []);
    expect(small?.slots).toHaveLength(2);
    expect(make({ lead: null }, helena ? [helena] : [])).toEqual([]);
  });
});
