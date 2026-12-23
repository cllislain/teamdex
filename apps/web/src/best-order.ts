import { playTeam } from './fighters.ts';
import type { Save, SavedTeam } from './save.ts';
import type { Unit } from './units.ts';

export interface Best {
  readonly slots: SavedTeam['slots'];
  readonly held: readonly string[];
  readonly total: number;
}

/** Every order of a short list. */
function orders<T>(list: readonly T[]): readonly (readonly T[])[] {
  if (list.length < 2) return [list];
  return list.flatMap((first, i) => orders(list.toSpliced(i, 1)).map((rest) => [first, ...rest]));
}

/** Trying every order of more people than this takes too long. */
const EVERY = 6;

/**
 * The action order that deals the most damage in the battle estimate, with nobody or one person waiting until turn 3.
 * Up to six people it tries every order; with more it keeps moving one person until nothing helps any more.
 */
export function bestOrder(team: SavedTeam, units: ReadonlyMap<string, Unit>, save: Save, spStart: number): Best {
  const score = (slots: SavedTeam['slots'], held: readonly string[]): Best => ({
    slots,
    held,
    total: playTeam({ ...team, slots, held: [...held] }, units, save, spStart).total,
  });
  let best = score(team.slots, team.held);
  // Ties keep what is there, so nobody is moved for nothing.
  const consider = (next: Best): boolean => {
    if (next.total <= best.total * 1.0001) return false;
    best = next;
    return true;
  };
  const waiting: readonly (readonly string[])[] = [[], ...team.slots.map((s) => [s.unitId])];
  if (team.slots.length <= EVERY) {
    for (const slots of orders(team.slots)) for (const held of waiting) consider(score([...slots], held));
    return best;
  }
  let isBetter = true;
  while (isBetter) {
    isBetter = false;
    for (const slot of best.slots) {
      for (const to of best.slots.keys()) {
        const { slots, held } = best;
        const moved = slots.toSpliced(slots.indexOf(slot), 1).toSpliced(to, 0, slot);
        if (consider(score(moved, held))) isBetter = true;
      }
    }
    for (const held of waiting) if (consider(score(best.slots, held))) isBetter = true;
  }
  return best;
}
