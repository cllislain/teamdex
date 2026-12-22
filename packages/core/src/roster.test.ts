import { describe, expect, it } from 'vitest';
import { loadRoster, slugify } from './roster.ts';

const source = {
  title: 'Heroes',
  url: 'https://example.org/wiki/Heroes',
  license: 'CC BY-SA 4.0',
  lastEdited: '2026-01-02',
};
const file = (units: unknown[]) => ({ source, units });

describe('loadRoster', () => {
  it('gives every unit an id, a group and a readable name', () => {
    const { units } = loadRoster(file([{ character: 'Ava', costume: "Night's Watch", stars: 5 }]));
    expect(units).toEqual([
      {
        id: 'ava-night-s-watch',
        name: "Ava (Night's Watch)",
        groupId: 'ava',
        character: 'Ava',
        costume: "Night's Watch",
        stars: 5,
      },
    ]);
  });

  it('allows the same costume name on two characters', () => {
    const units = ['Ava', 'Bo'].map((character) => ({ character, costume: 'Pool Party', stars: 5 }));
    expect(loadRoster(file(units)).units.map((u) => u.id)).toEqual(['ava-pool-party', 'bo-pool-party']);
  });

  it('refuses a unit listed twice', () => {
    const ava = { character: 'Ava', costume: 'Knight', stars: 5 };
    expect(() => loadRoster(file([ava, { ...ava, costume: 'knight' }]))).toThrow(
      'The roster lists Ava (knight) twice.',
    );
  });

  it('keeps the game id, and refuses the same one twice', () => {
    const unit = (character: string, gameId: string) => ({ character, costume: 'Knight', stars: 5, gameId });
    expect(loadRoster(file([unit('Ava', '000101')])).units[0]?.gameId).toBe('000101');
    expect(() => loadRoster(file([unit('Ava', '000101'), unit('Bo', '000101')]))).toThrow('share the game id 000101');
  });

  it('refuses a unit without a costume, and a file without a source', () => {
    expect(() => loadRoster(file([{ character: 'Ava', costume: '', stars: 5 }]))).toThrow();
    expect(() => loadRoster({ units: [{ character: 'Ava', costume: 'Knight', stars: 5 }] })).toThrow();
  });
});

describe('slugify', () => {
  it('keeps letters and digits and joins the rest with single hyphens', () => {
    expect(slugify('  Ame-no-Mitori: DJ 2! ')).toBe('ame-no-mitori-dj-2');
  });
});
