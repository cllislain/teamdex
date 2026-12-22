import { describe, expect, it } from 'vitest';
import { buffCoverage } from './coverage.ts';
import { testPack } from './test-pack.ts';

describe('buffCoverage', () => {
  const buffs = new Map<string, readonly string[]>([
    ['ava-knight', ['shield']],
    ['cy-cleric', ['heal', 'shield']],
    ['bo-archer', []],
  ]);

  it('lists providers in action order and the categories nobody covers', () => {
    const team = { slots: [{ unitId: 'cy-cleric' }, { unitId: 'bo-archer' }, { unitId: 'ava-knight' }] };
    const { covered, gaps } = buffCoverage(testPack, team, buffs);
    expect(covered).toEqual([
      { categoryId: 'shield', name: 'Shield', providers: ['cy-cleric', 'ava-knight'] },
      { categoryId: 'heal', name: 'Heal', providers: ['cy-cleric'] },
    ]);
    expect(gaps.map((g) => g.categoryId)).toEqual(['atk']);
  });

  it('treats units with no buff data as providing nothing', () => {
    const { covered } = buffCoverage(testPack, { slots: [{ unitId: 'di-rogue' }] }, buffs);
    expect(covered).toEqual([]);
  });
});
