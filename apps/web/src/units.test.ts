import { roster } from '@teamdex/game-brown-dust-2';
import { describe, expect, it } from 'vitest';
import { emptySave, newTeam } from './save.ts';
import { buildCharacters, buildUnits, fitSave, initials, matches, spOf, withLevels } from './units.ts';

const all = roster.flatMap((u) => u.gameId ?? []);
const none = { portrait: [], outfit: [], gear: [], element: [], place: [], buff: [], emblem: [] };
const portraits = (portrait: string[]) => ({ ...none, portrait });

describe('buildUnits', () => {
  it('gives every costume its own portrait', () => {
    const units = buildUnits(portraits(all));
    expect(units).toHaveLength(roster.length);
    expect(new Set(units.map((u) => u.portrait)).size).toBe(roster.length);
  });

  it('still lists a costume whose portrait is missing', () => {
    expect(buildUnits(none).filter((u) => u.portrait !== null)).toEqual([]);
    expect(buildUnits(none)).toHaveLength(roster.length);
  });

  it('puts portraits the data does not know last, as new units', () => {
    const units = buildUnits(portraits([...all, '999901']));
    expect(units.at(-1)).toMatchObject({ isNew: true, portrait: '/pictures/portrait/999901.png', numbers: null });
    expect(units.at(-2)?.isNew).toBe(false);
  });
});

describe('buildCharacters', () => {
  it('has all 88, each with their own costumes and address', () => {
    const characters = buildCharacters(buildUnits(none), none);
    expect(characters).toHaveLength(88);
    expect(new Set(characters.map((c) => c.slug)).size).toBe(88);
    expect(characters.flatMap((c) => c.costumes)).toHaveLength(roster.length);
    // Celia's costumes sit in two groups in the game's files.
    expect(characters.find((c) => c.slug === 'celia')?.costumes).toHaveLength(3);
  });

  it('adds a new costume to the character it belongs to', () => {
    const units = buildUnits(portraits(['000577']));
    expect(buildCharacters(units, none).find((c) => c.slug === 'rou')?.costumes).toHaveLength(5);
  });

  it('shows gear only when its picture exists', () => {
    const units = buildUnits(none);
    const lathel = (gear: string[]) => buildCharacters(units, { ...none, gear }).find((c) => c.slug === 'lathel');
    const id = lathel([])?.attributes?.gear ?? '';
    expect(lathel([])?.gearPicture).toBeNull();
    expect(lathel([id])?.gearPicture).toBe(`/pictures/gear/${id}.png`);
  });
});

describe('levels', () => {
  const units = buildUnits(none);
  const ROU = 'rou-red-riding-hood';
  const save = emptySave();
  const rou = (part: Partial<typeof save>) => {
    const unit = withLevels(units, { ...save, ...part }).find((u) => u.id === ROU);
    if (!unit) throw new Error('Rou is missing');
    return unit;
  };

  it('counts what the owner has not listed at its best', () => {
    expect(rou({})).toMatchObject({ level: 5, open: true, mine: false });
    expect(spOf(rou({}))).toBe(2);
    const wiggle = units.find((u) => u.id === 'wiggle-bomb-fanatic');
    expect(wiggle && spOf(wiggle)).toBeNull();
  });

  it('counts his own level, and potentials only once they are open', () => {
    expect([0, 1, 3].map((level) => spOf(rou({ owned: { [ROU]: level } })))).toEqual([4, 4, 3]);
    expect(spOf(rou({ owned: { [ROU]: 1 }, potentials: [ROU] }))).toBe(3);
  });

  it('can count everyone at +5 anyway, and still knows whose they are', () => {
    const unit = rou({ owned: { [ROU]: 1 }, desk: { ...save.desk, levels: 'full' } });
    expect(unit).toMatchObject({ level: 5, open: true, mine: true });
  });
});

describe('text', () => {
  it('finds words in any order and case, and everything for an empty search', () => {
    expect(matches('CAT rou', 'Rou Stray Cat')).toBe(true);
    expect(matches('  ', 'Rou')).toBe(true);
    expect(matches('zzz', 'Rou')).toBe(false);
  });

  it.each([
    ['Adventurer of the Unknown', 'AU'],
    ['B-Rank Idol', 'BR'],
    ['Apostle', 'A'],
  ])('shortens %s to %s', (name, short) => {
    expect(initials(name)).toBe(short);
  });
});

describe('fitSave', () => {
  const tyr = roster.find((u) => u.id === 'tyr-starlight-guardian');
  const withUnits = (...ids: string[]) => {
    const team = { ...newTeam('a', 'A'), slots: ids.map((unitId, col) => ({ unitId, row: 0, col })), held: ids };
    const owned = Object.fromEntries(ids.map((id) => [id, 2]));
    const notes = Object.fromEntries(ids.map((id) => [id, 'mine']));
    return { ...emptySave(), owned, notes, teams: [team], currentId: 'a' };
  };

  it('changes nothing when every unit exists', () => {
    const save = withUnits('tyr-starlight-guardian');
    expect(fitSave(save, buildUnits(none))).toEqual({ save, lost: [] });
  });

  it('turns a stand-in into its costume once the data names it', () => {
    const { save, lost } = fitSave(withUnits(`game-${tyr?.gameId ?? ''}`), buildUnits(none));
    expect(save).toEqual(withUnits('tyr-starlight-guardian'));
    expect(lost).toEqual([]);
  });

  it('keeps a stand-in while its picture is missing, and names what it had to leave out', () => {
    const { save, lost } = fitSave(withUnits('game-999901', 'gone'), buildUnits(none, ['game-999901', 'gone']));
    expect(save).toEqual(withUnits('game-999901'));
    expect(lost).toEqual(['gone']);
  });
});
