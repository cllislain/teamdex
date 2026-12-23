import { describe, expect, it } from 'vitest';
import { bestOrder } from './best-order.ts';
import { playTeam } from './fighters.ts';
import { emptySave, VALZE } from './save.ts';
import { buildUnits } from './units.ts';

const none = { portrait: [], outfit: [], gear: [], element: [], place: [], buff: [], emblem: [] };
const units = new Map(buildUnits(none).map((u) => [u.id, u]));
const save = emptySave();

describe('bestOrder', () => {
  it.each(VALZE)('never does worse than $name as it is, and keeps everyone', (team) => {
    const best = bestOrder(team, units, save, 15);
    expect(best.total).toBeGreaterThanOrEqual(playTeam(team, units, save, 15).total);
    expect(best.slots.map((s) => s.unitId).toSorted()).toEqual(team.slots.map((s) => s.unitId).toSorted());
    expect(playTeam({ ...team, slots: best.slots, held: [...best.held] }, units, save, 15).total).toBe(best.total);
  });

  it('puts the buffs back in front of the attacker', () => {
    const [team] = VALZE;
    const wrong = { ...team, slots: team.slots.toReversed() };
    const best = bestOrder(wrong, units, save, 15);
    expect(best.total).toBeGreaterThan(playTeam(wrong, units, save, 15).total);
    expect(best.slots.at(-1)?.unitId).toBe('valze-dominant-santa');
  });

  it('finds a better one with seven too, where it does not try everything', () => {
    const [team] = VALZE;
    const more = ['rou-red-riding-hood', 'liberta-dark-saintess'].map((unitId, i) => ({ unitId, row: 4, col: i }));
    const seven = { ...team, modeId: 'guild-raid', slots: [...team.slots.toReversed(), ...more] };
    const best = bestOrder(seven, units, save, 15);
    expect(best.slots).toHaveLength(7);
    expect(best.total).toBeGreaterThan(playTeam(seven, units, save, 15).total);
  });
});
