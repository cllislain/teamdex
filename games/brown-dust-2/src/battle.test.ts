import { describe, expect, it } from 'vitest';
import { fight, skillsByUnit, type BattleRules, type Fighter, type Foe } from './index.ts';

const rules: BattleRules = { lastTurn: 5, spStart: 15, spMax: 20, spPerTurn: 0, spPerBasic: 1 };
const foe: Foe = { def: 0, mres: 0, element: null, targets: 1 };
/** No crits and no property bonus, so the numbers can be checked by hand. */
const stats = { hp: 10_000, attack: 1000, critRate: 0, critDamage: 50, property: 50 };
const unit = (id: string, over: Partial<Fighter> = {}): Fighter => ({
  id,
  element: 'dark',
  damage: 'magic',
  skill: skillsByUnit.get(id) ?? null,
  level: 5,
  sp: 3,
  cooldown: 3,
  stats,
  held: false,
  ...over,
});
const VALZE = 'valze-dominant-santa';
const once = { ...rules, lastTurn: 1 };

describe('fight', () => {
  it('adds up a hit and its bleed by hand: 500% with one chain, then 300% twice', () => {
    const { turns } = fight([unit(VALZE)], foe, once);
    expect(turns[0]?.actions[0]?.damage).toBeCloseTo(5500);
    expect(turns[0]?.ticks[0]?.damage).toBeCloseTo(6000);
  });

  it('uses the skill, waits for the cooldown, and tracks SP', () => {
    const { turns } = fight([unit(VALZE)], foe, rules);
    expect(turns.map((t) => t.actions[0]?.did)).toEqual(['skill', 'basic', 'skill']);
    expect(turns[1]?.actions[0]?.why).toBe('cooldown');
    expect(turns.map((t) => t.spAfter)).toEqual([12, 13, 10]);
  });

  it('falls back to a basic attack when SP runs out, and says why', () => {
    const { turns } = fight([unit(VALZE, { sp: 16 })], foe, once);
    expect(turns[0]?.actions[0]).toMatchObject({ did: 'basic', why: 'sp', cost: 0 });
  });

  it('buffs whoever acts later, not earlier', () => {
    const helena = unit('helena-b-rank-idol', { element: 'light' });
    const first = fight([helena, unit(VALZE)], foe, once).turns[0]?.actions[1]?.damage;
    const last = fight([unit(VALZE), helena], foe, once).turns[0]?.actions[0]?.damage;
    // +75% M.ATK, and +50% crit rate at +50% crit damage.
    expect(first).toBeCloseTo(5500 * 1.75 * 1.25);
    expect(last).toBeCloseTo(5500);
  });

  it('gives Sunny Inn Hand Helena only to the next attacker', () => {
    const team = [unit('helena-sunny-inn-hand'), unit(VALZE), unit('venaka-dj', { element: 'wind' })];
    const [, valze, venaka] = fight(team, foe, { ...once, spStart: 20 }).turns[0]?.actions ?? [];
    expect(valze?.damage).toBeCloseTo(5500 * 2.5);
    expect(venaka?.damage).toBeCloseTo(9000 * 1.2);
  });

  it('stops Beachside Angel once the target has more than 5 chains', () => {
    const team = [unit('teresse-beachside-angel'), unit('wilhelmina-iron-monarch', { damage: 'physical' })];
    const hits = fight(team, foe, once).turns[0]?.actions[1]?.hits ?? [];
    expect(hits[4]).toBeCloseTo(810 * 1.5 * 2.6);
    expect(hits[5]).toBeCloseTo(810 * 1.6);
  });

  it('counts property damage only with the right element', () => {
    const light = fight([unit(VALZE)], { ...foe, element: 'light' }, once).turns[0]?.actions[0]?.damage;
    expect(light).toBeCloseTo(5500 * 1.5);
  });

  it('lets shred land before the hit when the skill says so', () => {
    const damage = fight([unit('venaka-dj')], { ...foe, mres: 50 }, once).turns[0]?.actions[0]?.damage;
    expect(damage).toBeCloseTo(9000 * 1.1);
  });

  it('spends bleeds on Tricky Lover', () => {
    const team = [unit('valze-night-of-betrayal', { sp: 5 }), unit('dalvi-tricky-lover', { element: 'wind', sp: 6 })];
    const [turn] = fight(team, foe, once).turns;
    expect(turn?.actions[1]?.damage).toBeCloseTo(2600 * 1.3);
    expect(turn?.ticks).toEqual([]);
  });

  it('follows a plan', () => {
    const { turns } = fight([unit(VALZE)], foe, rules, (_, turn) => (turn === 1 ? 'skip' : 'skill'));
    expect(turns.map((t) => t.actions[0]?.did)).toEqual(['skip', 'skill', 'basic']);
  });

  it('plays every costume without a wrong number', () => {
    for (const id of skillsByUnit.keys()) {
      const { total } = fight([unit(id)], { def: 20, mres: 20, element: 'light', targets: 3 }, rules);
      expect(Number.isFinite(total), id).toBe(true);
    }
  });
});
