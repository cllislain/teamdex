import { describe, expect, it } from 'vitest';
import { instructions, OWNED_FORMAT, readOwned, together } from './owned.ts';
import { buildUnits } from './units.ts';

const units = buildUnits({ portrait: [], outfit: [], gear: [], element: [], place: [], buff: [], emblem: [] });
const read = (costumes: unknown, more: object = {}) =>
  readOwned(JSON.stringify({ format: OWNED_FORMAT, version: 1, costumes, ...more }), units);
const short = (r: ReturnType<typeof read>) => r?.found.map((f) => [f.unit.id, f.level, f.sure]);

describe('instructions', () => {
  it('name every costume, and their own example can be read back', () => {
    const all = instructions(units);
    for (const u of units) expect(all).toContain(u.costume);
    const example = all.slice(all.indexOf('Format\n'), all.indexOf('Names (character'));
    expect(short(readOwned(example, units))).toEqual([['valze-dominant-santa', 0, true]]);
  });
});

describe('readOwned', () => {
  it('reads every costume by the names in the instructions', () => {
    const reading = read(units.map((u, i) => ({ character: u.character, costume: u.costume, level: i % 6 })));
    expect(reading?.found).toHaveLength(units.length);
    expect(reading?.found.every((f, i) => f.sure && f.unit === units[i] && f.level === i % 6)).toBe(true);
  });

  it('finds the list inside an answer with text and a code block', () => {
    const answer =
      'Here you go!\n```json\n[{"character":"valze","costume":"DOMINANT SANTA","level":"+3"}]\n```\nEnjoy.';
    expect(short(readOwned(answer, units))).toEqual([['valze-dominant-santa', 3, true]]);
  });

  it('guesses a misread name, and says that it did', () => {
    expect(short(read([{ character: 'Valze', costume: 'Dominent Santa', level: 1 }]))).toEqual([
      ['valze-dominant-santa', 1, false],
    ]);
    expect(short(read([{ character: 'Walze', costume: 'Night of Betrayal', level: 1 }]))).toEqual([
      ['valze-night-of-betrayal', 1, false],
    ]);
  });

  it('keeps what it cannot place, and what the AI was unsure about', () => {
    const reading = read([{ character: 'Gandalf', costume: 'Grey Wizard', level: 5 }], { unsure: ['Row 2, blurry'] });
    expect(reading).toEqual({ found: [], unknown: ['Gandalf Grey Wizard', 'Row 2, blurry'] });
  });

  it('counts a costume once, at its higher level, and takes no level it cannot trust', () => {
    const santa = { character: 'Valze', costume: 'Dominant Santa' };
    expect(short(read([{ ...santa, level: 1 }, { ...santa, level: 4 }, santa]))).toEqual([
      ['valze-dominant-santa', 4, true],
    ]);
    for (const level of [null, 9, -1, 2.5, 'Lv. 100']) expect(short(read([{ ...santa, level }]))?.[0]?.[1]).toBeNull();
  });

  it.each(['', 'sorry, I cannot see any pictures', '{"teams": []}', '{"costumes": 5}', '{"costumes": ['])(
    'says no to %j',
    (text) => {
      expect(readOwned(text, units)).toBeNull();
    },
  );

  it('skips broken entries instead of giving up', () => {
    expect(short(read([null, 5, {}, { character: 'Tyr', costume: 'Starlight Guardian', level: 2 }]))).toEqual([
      ['tyr-starlight-guardian', 2, true],
    ]);
  });

  it('puts batches together', () => {
    const one = read([{ character: 'Tyr', costume: 'Starlight Guardian', level: 1 }]);
    const two = read([
      { character: 'Tyr', costume: 'Starlight Guardian', level: 2 },
      { character: 'X', costume: 'Y' },
    ]);
    const both = together([one, two].flatMap((r) => r ?? []));
    expect(short(both)).toEqual([['tyr-starlight-guardian', 2, true]]);
    expect(both.unknown).toEqual(['X Y']);
  });
});
