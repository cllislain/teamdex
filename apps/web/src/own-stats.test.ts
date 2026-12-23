import { describe, expect, it } from 'vitest';
import { readStats, statsInstructions, STATS_FORMAT } from './own-stats.ts';
import { buildCharacters, buildUnits } from './units.ts';

const none = { portrait: [], outfit: [], gear: [], element: [], place: [], buff: [], emblem: [] };
const characters = buildCharacters(buildUnits(none), none);
const read = (list: unknown, more: object = {}) =>
  readStats(JSON.stringify({ format: STATS_FORMAT, version: 1, characters: list, ...more }), characters);
const first = (r: ReturnType<typeof read>) => r?.found[0];

describe('statsInstructions', () => {
  it('name everyone, and their own example can be read back', () => {
    const all = statsInstructions(characters);
    for (const c of characters) expect(all).toContain(c.name);
    const example = all.slice(all.indexOf('Format\n'), all.indexOf('\nNames\n'));
    // Valze deals magic damage, so her M.ATK is the attack that counts.
    expect(first(readStats(example, characters))).toMatchObject({
      sure: true,
      stats: { attack: 1450, critRate: 49, critDamage: 303, property: 50, hp: 5000 },
    });
  });
});

describe('readStats', () => {
  it('takes ATK for physical characters, and numbers written the way games write them', () => {
    const tyr = first(read([{ character: 'tyr', atk: '2,310', matk: 100, critRate: '49.5%', hp: '12,345' }]));
    expect(tyr?.stats).toEqual({ attack: 2310, critRate: 49.5, hp: 12345 });
  });

  it('leaves out what was not readable instead of inventing it', () => {
    const odd = { atk: '1,2,3', critRate: -5, critDamage: 99999, propertyDamage: null, hp: 'about 5000' };
    expect(read([{ character: 'Tyr', ...odd }])).toEqual({ found: [], unknown: ['Tyr: no number could be read'] });
  });

  it('puts two halves of one character together', () => {
    const reading = read([
      { character: 'Tyr', atk: 2000 },
      { character: 'Tyr', critRate: 80 },
    ]);
    expect(first(reading)?.stats).toEqual({ attack: 2000, critRate: 80 });
  });

  it('guesses a misread name and says so, and keeps strangers apart', () => {
    const reading = read(
      [
        { character: 'Scheherezade', matk: 1000 },
        { character: 'Gandalf', atk: 1 },
      ],
      { unsure: ['Blurry'] },
    );
    expect(first(reading)).toMatchObject({ sure: false, character: { slug: 'scheherazade' } });
    expect(reading?.unknown).toEqual(['Gandalf', 'Blurry']);
  });

  it.each(['', 'no pictures here', '{"costumes": []}'])('says no to %j', (text) => {
    expect(readStats(text, characters)).toBeNull();
  });
});
