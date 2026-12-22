import { fight, type BattleLog, type Fighter, type Stats } from '@teamdex/game-brown-dust-2';
import type { Save, SavedTeam } from './save.ts';
import { cooldownAt, spOf, type Unit } from './units.ts';

/**
 * Numbers to start from until the owner types his own: BD2 Guide's "developing" build of an attacker, with UR gear at +9.
 * https://browndust2meta.com/characters/valze/
 */
const USUAL_STATS: Stats = { hp: 5000, attack: 1450, critRate: 49, critDamage: 303, property: 50 };

/** The same for someone who only supports: https://browndust2meta.com/characters/arines/ */
const SUPPORT_STATS: Stats = { hp: 6000, attack: 630, critRate: 10, critDamage: 140, property: 50 };

export const statsOf = (save: Pick<Save, 'stats'>, unit: Unit): Stats =>
  save.stats[unit.slug] ?? (unit.skill?.attack ? USUAL_STATS : SUPPORT_STATS);

export function fighterOf(unit: Unit, save: Save, held: boolean): Fighter {
  const level = save.owned[unit.id] ?? 0;
  return {
    id: unit.id,
    element: unit.attributes?.element ?? null,
    damage: unit.attributes?.damage ?? 'physical',
    skill: unit.skill,
    level,
    sp: spOf(unit, save),
    // Three turns is the most common cooldown; it stands in where nobody lists one.
    cooldown: cooldownAt(unit, level, save.potentials.includes(unit.id)) ?? 3,
    stats: statsOf(save, unit),
    held,
  };
}

/** Plays a saved team with the owner's levels, stats and plan. */
export function playTeam(team: SavedTeam, units: ReadonlyMap<string, Unit>, save: Save, spStart: number): BattleLog {
  const plan = save.plans[team.id] ?? {};
  const { def, mres, element, targets, lastTurn, spPerTurn, spPerBasic } = save.fight;
  const fighters = team.slots.flatMap((s) => {
    const unit = units.get(s.unitId);
    return unit ? [fighterOf(unit, save, team.held.includes(s.unitId))] : [];
  });
  const rules = { lastTurn, spStart, spMax: 20, spPerTurn, spPerBasic };
  return fight(fighters, { def, mres, element, targets }, rules, (id, turn) => plan[`${turn} ${id}`] ?? 'skill');
}
