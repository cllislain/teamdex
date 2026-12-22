import { describe, expect, it } from 'vitest';
import { findMode, validateTeam, type UnitInfo } from '@teamdex/core';
import { brownDust2 } from './index.ts';

const units = new Map<string, UnitInfo>(
  [
    { id: 'rou-red-riding-hood', name: 'Rou (Red Riding Hood)', groupId: 'rou' },
    { id: 'rou-stray-cat', name: 'Rou (Stray Cat)', groupId: 'rou' },
    { id: 'liberta-dark-saintess', name: 'Liberta (Dark Saintess)', groupId: 'liberta' },
  ].map((u) => [u.id, u]),
);

describe('Brown Dust 2 pack', () => {
  it('loads with CC BY-SA attribution for its source', () => {
    expect(brownDust2.sources).toEqual([
      expect.objectContaining({ name: 'Brown Dust 2 Wiki', license: 'CC BY-SA 4.0' }),
    ]);
  });

  it('fields 5 units on a 3x4 grid by default and 7 on 5x5 in Guild Raid', () => {
    expect(findMode(brownDust2)).toMatchObject({ teamSize: 5, battlefield: { rows: 3, cols: 4 } });
    expect(findMode(brownDust2, 'guild-raid')).toMatchObject({ teamSize: 7, battlefield: { rows: 5, cols: 5 } });
  });

  it('starts every fight with a shared pool of 15 SP', () => {
    expect(brownDust2.sharedResource).toEqual({ name: 'SP', start: 15 });
  });

  it('rejects two costumes of the same character', () => {
    const team = {
      slots: [
        { unitId: 'rou-red-riding-hood', position: { row: 0, col: 0 } },
        { unitId: 'rou-stray-cat', position: { row: 0, col: 1 } },
        { unitId: 'liberta-dark-saintess', position: { row: 1, col: 0 } },
      ],
    };
    expect(validateTeam(brownDust2, team, units).map((i) => i.message)).toEqual([
      'Rou (Red Riding Hood) and Rou (Stray Cat) are the same character; a team can have only one.',
    ]);
  });
});
