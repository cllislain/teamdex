import type { Damage } from '@teamdex/game-brown-dust-2';
import { bestOrder } from './best-order.ts';
import { playTeam } from './fighters.ts';
import { arrange, spotFor } from './formation.ts';
import type { Save, SavedTeam } from './save.ts';
import type { Unit } from './units.ts';

export interface Wish {
  readonly modeId: string;
  readonly size: number;
  readonly field: { readonly rows: number; readonly cols: number };
  /** Who the team works for. null tries everyone who attacks. */
  readonly lead: Unit | null;
  /** Who has to be on it. */
  readonly fixed: readonly Unit[];
  /** Only teams that work for this kind of damage. */
  readonly damage: Damage | null;
  /** At least one who heals or guards, because the estimate does not see who dies. */
  readonly safe: boolean;
}
export interface Made extends Pick<SavedTeam, 'slots' | 'held'> {
  readonly lead: Unit;
  readonly total: number;
}

/** How many teams it follows at a time, first for everyone who could lead and then for the best of them. */
const NARROW = 1;
const WIDE = 8;
const LEADS = 8;

export const keepsAlive = (u: Unit): boolean =>
  u.skill?.gives?.some((g) => g === 'heal' || g === 'energy-guard') === true;

/** Support first, those who bring SP before the others, and whoever the team works for last. */
function inOrder(units: readonly Unit[], lead: Unit): readonly Unit[] {
  const rank = (u: Unit) => (u === lead ? 3 : u.skill?.attack ? 2 : u.skill?.gives?.includes('sp') ? 0 : 1);
  return units.toSorted((a, b) => rank(a) - rank(b));
}

/**
 * Builds the teams that deal the most in the fight he set up. It starts with one attacker and keeps adding whoever helps
 * most, following several teams at once; at the end the best ones get their best action order. Gives back how far it is,
 * from 0 to 1, so the page can breathe in between.
 */
export function* makeTeams(
  candidates: readonly Unit[],
  units: ReadonlyMap<string, Unit>,
  save: Save,
  spStart: number,
  wish: Wish,
): Generator<number, readonly Made[]> {
  const { size, fixed, safe, modeId, field } = wish;
  const team = (members: readonly Unit[]): SavedTeam => ({
    id: 'maker',
    name: 'maker',
    modeId,
    held: [],
    slots: members.map((u, i) => ({ unitId: u.id, row: 0, col: i })),
  });
  const totalOf = (members: readonly Unit[], lead: Unit) =>
    playTeam(team(inOrder(members, lead)), units, save, spStart).total;

  /** The best `width` full teams around one attacker. */
  function* around(lead: Unit, width: number): Generator<undefined, readonly (readonly Unit[])[]> {
    const start = [lead, ...fixed.filter((u) => u.character !== lead.character)];
    let teams: readonly (readonly Unit[])[] = [start];
    while (teams[0] && teams[0].length < size) {
      const next = new Map<string, { members: readonly Unit[]; total: number }>();
      for (const members of teams) {
        const names = new Set(members.map((u) => u.character));
        const mustGuard = safe && members.length === size - 1 && !members.some(keepsAlive);
        for (const u of candidates) {
          if (names.has(u.character) || (mustGuard && !keepsAlive(u))) continue;
          const all = [...members, u];
          const key = all
            .map((x) => x.id)
            .toSorted()
            .join();
          if (!next.has(key)) next.set(key, { members: all, total: totalOf(all, lead) });
        }
        yield undefined;
      }
      // Nobody left to add: a smaller team is better than none.
      if (next.size === 0) break;
      teams = [...next.values()]
        .toSorted((a, b) => b.total - a.total)
        .slice(0, width)
        .map((t) => t.members);
    }
    return teams;
  }

  const couldLead = wish.lead
    ? [wish.lead]
    : [...new Set([...fixed, ...candidates])].filter(
        (u) =>
          u.skill?.attack !== undefined &&
          (wish.damage === null || u.attributes?.damage === wish.damage) &&
          (fixed.includes(u) || !fixed.some((f) => f.character === u.character)),
      );
  // With a full team given, there is nothing to look for but the order.
  const isFull = (lead: Unit) => fixed.length >= size && !fixed.includes(lead);

  let leads = couldLead.filter((u) => !isFull(u));
  if (leads.length > LEADS) {
    const quick: { lead: Unit; total: number }[] = [];
    for (const [i, lead] of leads.entries()) {
      const run = around(lead, NARROW);
      let step = run.next();
      while (step.done !== true) step = run.next();
      quick.push({ lead, total: totalOf(step.value[0] ?? [lead], lead) });
      yield (0.6 * (i + 1)) / leads.length;
    }
    leads = quick
      .toSorted((a, b) => b.total - a.total)
      .slice(0, LEADS)
      .map((q) => q.lead);
  }

  const made: Made[] = [];
  for (const [i, lead] of leads.entries()) {
    const run = around(lead, WIDE);
    let step = run.next();
    while (step.done !== true) {
      yield 0.6 + (0.4 * i) / leads.length;
      step = run.next();
    }
    const finals = step.value.slice(0, wish.lead ? 6 : 2).map((members) => {
      const { slots, held, total } = bestOrder(team(inOrder(members, lead)), units, save, spStart);
      return { slots, held: [...held], total, lead };
    });
    // Without a wish for someone, one team for each of them says more than six alike.
    made.push(...(wish.lead ? finals : finals.toSorted((a, b) => b.total - a.total).slice(0, 1)));
    yield 0.6 + (0.4 * (i + 1)) / leads.length;
  }

  const place = (m: Made): Made => {
    const ids = m.slots.map((s) => s.unitId);
    let slots = modeId === 'standard' ? arrange(ids, units) : [];
    // The bigger board has no usual places, so everyone takes the best free tile in turn.
    if (slots.length < ids.length) {
      slots = [];
      for (const unitId of ids) slots.push({ unitId, ...spotFor(unitId, units, slots, field) });
    }
    return { ...m, slots };
  };
  // Two attackers can lead the same five people. That is one team.
  const seen = new Set<string>();
  return made
    .toSorted((a, b) => b.total - a.total)
    .filter((m) => {
      const key = m.slots
        .map((s) => s.unitId)
        .toSorted()
        .join();
      return !seen.has(key) && seen.add(key);
    })
    .slice(0, 6)
    .map(place);
}
