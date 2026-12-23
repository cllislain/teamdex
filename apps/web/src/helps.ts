import { bestOrder } from './best-order.ts';
import { playTeam } from './fighters.ts';
import type { Save, SavedTeam } from './save.ts';
import { FULL, type Unit } from './units.ts';

/** Something to spend on, and how much more damage the team deals with it: 0.12 is 12% more. */
export interface Raise {
  readonly unit: Unit;
  readonly what: 'level' | 'potentials';
  readonly gain: number;
}
export interface Pull {
  readonly unit: Unit;
  /** Who makes room. */
  readonly out: Unit;
  readonly gain: number;
}

const membersOf = (team: SavedTeam, units: ReadonlyMap<string, Unit>): readonly Unit[] =>
  team.slots.flatMap((s) => units.get(s.unitId) ?? []);

/** One more upgrade, or open potentials, for each of his costumes on the team. The most useful first. */
export function raises(
  team: SavedTeam,
  units: ReadonlyMap<string, Unit>,
  save: Save,
  spStart: number,
): readonly Raise[] {
  const now = playTeam(team, units, save, spStart).total;
  if (now === 0) return [];
  const gainOf = (unit: Unit, next: Partial<Unit>) =>
    playTeam(team, new Map(units).set(unit.id, { ...unit, ...next }), save, spStart).total / now - 1;
  return membersOf(team, units)
    .filter((u) => u.mine)
    .flatMap((unit): Raise[] => [
      ...(unit.level < FULL ? [{ unit, what: 'level' as const, gain: gainOf(unit, { level: unit.level + 1 }) }] : []),
      ...(unit.open ? [] : [{ unit, what: 'potentials' as const, gain: gainOf(unit, { open: true }) }]),
    ])
    .toSorted((a, b) => b.gain - a.gain);
}

/** How many of the promising ones get their best order looked for, which takes longer. */
const CLOSER = 8;

/** Costumes he does not have that would make the team stronger as a fresh +0 copy, each in the place it fits best. */
export function pulls(team: SavedTeam, units: ReadonlyMap<string, Unit>, save: Save, spStart: number): readonly Pull[] {
  const members = membersOf(team, units);
  // Against the best order of the team as it is, so a better order alone does not count as help.
  const now = bestOrder(team, units, save, spStart).total;
  if (now === 0) return [];
  const swapped = (unit: Unit, out: Unit) => ({
    team: {
      ...team,
      slots: team.slots.map((s) => (s.unitId === out.id ? { ...s, unitId: unit.id } : s)),
      held: team.held.filter((id) => id !== out.id),
    },
    // A first copy is +0 without potentials, whatever the app counts otherwise.
    units: new Map(units).set(unit.id, { ...unit, level: 0, open: false }),
  });
  const tries = [...units.values()]
    .filter((u) => !u.mine && u.skill !== null)
    .flatMap((unit) => {
      const others = members.filter((m) => m.character !== unit.character);
      const twin = members.find((m) => m.character === unit.character);
      const best = (twin ? [twin] : others)
        .map((out) => {
          const next = swapped(unit, out);
          return { unit, out, total: playTeam(next.team, next.units, save, spStart).total };
        })
        .toSorted((a, b) => b.total - a.total)[0];
      return best ? [best] : [];
    })
    .toSorted((a, b) => b.total - a.total)
    .slice(0, CLOSER);
  return tries
    .map(({ unit, out }): Pull => {
      const next = swapped(unit, out);
      return { unit, out, gain: bestOrder(next.team, next.units, save, spStart).total / now - 1 };
    })
    .filter((p) => p.gain > 0.01)
    .toSorted((a, b) => b.gain - a.gain);
}
