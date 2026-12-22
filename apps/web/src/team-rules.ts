import { validateTeam, type GamePack, type Team, type UnitInfo } from '@teamdex/core';
import type { SavedTeam, Slot } from './save.ts';

export interface Tile {
  readonly row: number;
  readonly col: number;
}

/** What the rules need to know about a unit. */
export interface RuleUnit extends UnitInfo {
  readonly character: string;
  readonly costume: string;
}
/** A unit's SP cost, or null while nobody has checked it. */
export type Cost = (unitId: string) => number | null;
export type Units<U extends RuleUnit = RuleUnit> = ReadonlyMap<string, U>;

export type Placement =
  | { readonly ok: true; readonly team: SavedTeam }
  /** `swap` is where the unit could go instead: onto the same character's other costume. */
  | { readonly ok: false; readonly why: string; readonly swap?: Tile };

export const toTeam = (slots: readonly Slot[], modeId: string): Team => ({
  modeId,
  slots: slots.map(({ unitId, row, col }) => ({ unitId, position: { row, col } })),
});

export const slotAt = (team: SavedTeam, tile: Tile): Slot | undefined =>
  team.slots.find((s) => s.row === tile.row && s.col === tile.col);

/**
 * Puts a unit on a tile. From another tile, it trades places with whoever is there. From the list, it takes the place of
 * whoever is there, in the action order too. Says why when the team would break a rule.
 */
export function place(pack: GamePack, units: Units, team: SavedTeam, unitId: string, tile: Tile): Placement {
  const mine = team.slots.find((s) => s.unitId === unitId);
  const there = slotAt(team, tile);
  const { row, col } = tile;
  let slots: Slot[];
  let held = team.held;
  if (mine) {
    slots = team.slots.map((s) => {
      if (s === mine) return { unitId, row, col };
      return s === there ? { ...s, row: mine.row, col: mine.col } : s;
    });
  } else if (there) {
    slots = team.slots.map((s) => (s === there ? { unitId, row, col } : s));
    held = held.filter((id) => id !== there.unitId);
  } else {
    slots = [...team.slots, { unitId, row, col }];
  }

  const errors = validateTeam(pack, toTeam(slots, team.modeId), units).filter((i) => i.severity === 'error');
  const [first] = errors;
  if (!first) return { ok: true, team: { ...team, slots, held } };

  const unit = units.get(unitId);
  const twin = team.slots.find((s) => s.unitId !== unitId && units.get(s.unitId)?.groupId === unit?.groupId);
  if (unit && twin && errors.some((e) => e.code === 'duplicate-group')) {
    const other = units.get(twin.unitId)?.costume ?? 'another costume';
    return {
      ok: false,
      why: `${unit.character} is already here as ${other}.`,
      swap: { row: twin.row, col: twin.col },
    };
  }
  if (unit && errors.some((e) => e.code === 'too-many-units')) {
    return { ok: false, why: `The team is full. Drop ${unit.character} on someone to swap them.` };
  }
  return { ok: false, why: first.message };
}

export const takeOff = (team: SavedTeam, unitId: string): SavedTeam => ({
  ...team,
  slots: team.slots.filter((s) => s.unitId !== unitId),
  held: team.held.filter((id) => id !== unitId),
});

export const toggleHold = (team: SavedTeam, unitId: string): SavedTeam => {
  if (!team.slots.some((s) => s.unitId === unitId)) return team;
  const held = team.held.includes(unitId) ? team.held.filter((id) => id !== unitId) : [...team.held, unitId];
  return { ...team, held };
};

/** Moves a unit one step earlier (-1) or later (1) in the action order. */
export function reorder(team: SavedTeam, unitId: string, by: -1 | 1): SavedTeam {
  const from = team.slots.findIndex((s) => s.unitId === unitId);
  const slots = [...team.slots];
  const a = slots[from];
  const b = slots[from + by];
  if (!a || !b) return team;
  slots[from] = b;
  slots[from + by] = a;
  return { ...team, slots };
}

export interface TurnOne {
  readonly start: number;
  /** What the units with a known cost spend. */
  readonly spent: number;
  readonly short: number;
  /** Units acting on turn 1 whose cost nobody has checked. */
  readonly unknown: readonly RuleUnit[];
  /** Holding this unit back makes turn 1 fit. */
  readonly holdBack: RuleUnit | null;
}

/** Whether everyone who acts on turn 1 can pay for it from the shared pool. */
export function turnOne(pack: GamePack, units: Units, team: SavedTeam, cost: Cost): TurnOne {
  const start = pack.sharedResource?.start ?? 0;
  const acting = team.slots.flatMap((s) => (team.held.includes(s.unitId) ? [] : (units.get(s.unitId) ?? [])));
  const spent = acting.reduce((sum, u) => sum + (cost(u.id) ?? 0), 0);
  const short = Math.max(0, spent - start);
  return {
    start,
    spent,
    short,
    unknown: acting.filter((u) => cost(u.id) === null),
    holdBack: short > 0 ? (acting.findLast((u) => (cost(u.id) ?? 0) >= short) ?? null) : null,
  };
}
