import { roster } from '@teamdex/game-brown-dust-2';
import { describe, expect, it } from 'vitest';
import { emptySave, newTeam } from './save.ts';
import { buildUnits, fitSave, search } from './units.ts';

const all = roster.flatMap((u) => u.gameId ?? []);

describe('buildUnits', () => {
  it('gives every costume its own portrait', () => {
    const units = buildUnits(all);
    expect(units).toHaveLength(roster.length);
    expect(new Set(units.map((u) => u.portrait)).size).toBe(roster.length);
  });

  it('still lists a costume whose portrait is missing', () => {
    expect(buildUnits([]).filter((u) => u.portrait !== null)).toEqual([]);
    expect(buildUnits([])).toHaveLength(roster.length);
  });

  it('puts portraits the data does not know first, as new units', () => {
    const [first, second] = buildUnits([...all, '999901']);
    expect(first).toMatchObject({ isNew: true, portrait: '/portraits/999901.png', sp: null });
    expect(second?.isNew).toBe(false);
  });
});

describe('search', () => {
  it('finds a unit by parts of both names, in any order and case', () => {
    expect(search(buildUnits([]), 'STRAY rou').map((u) => u.id)).toEqual(['rou-stray-cat']);
  });

  it('finds everyone for an empty search and nobody for nonsense', () => {
    expect(search(buildUnits([]), '  ')).toHaveLength(roster.length);
    expect(search(buildUnits([]), 'zzzz')).toEqual([]);
  });
});

describe('fitSave', () => {
  const tyr = roster.find((u) => u.id === 'tyr-starlight-guardian');
  const withUnits = (...ids: string[]) => {
    const team = { ...newTeam('a', 'A'), slots: ids.map((unitId, col) => ({ unitId, row: 0, col })), held: ids };
    return { ...emptySave(), owned: ids, teams: [team], currentId: 'a' };
  };

  it('changes nothing when every unit exists', () => {
    const save = withUnits('tyr-starlight-guardian');
    expect(fitSave(save, buildUnits([]))).toEqual({ save, lost: [] });
  });

  it('turns a stand-in into its costume once the data names it', () => {
    const { save, lost } = fitSave(withUnits(`game-${tyr?.gameId ?? ''}`), buildUnits([]));
    expect(save).toEqual(withUnits('tyr-starlight-guardian'));
    expect(lost).toEqual([]);
  });

  it('keeps a stand-in while its picture is missing, and names what it had to leave out', () => {
    const { save, lost } = fitSave(withUnits('game-999901', 'gone'), buildUnits([], ['game-999901', 'gone']));
    expect(save).toEqual(withUnits('game-999901'));
    expect(lost).toEqual(['gone']);
  });
});
