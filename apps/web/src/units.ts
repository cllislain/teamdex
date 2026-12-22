import {
  elementOf,
  ELEMENTS,
  kitsByUnit,
  roster,
  unitForNewPortrait,
  type BrownDust2Unit,
  type Element,
  type Kit,
} from '@teamdex/game-brown-dust-2';
import type { Save } from './save.ts';

/** A unit as the app shows it. */
export interface AppUnit extends BrownDust2Unit {
  readonly element: Element | null;
  readonly kit: Kit | null;
  readonly sp: number | null;
  /** The web address of its portrait, or null when the picture folder has none. */
  readonly portrait: string | null;
  /** True when only its picture is known. */
  readonly isNew: boolean;
}

const STAND_IN = /^game-(\d{6})$/;

/**
 * Every costume in the data, plus a stand-in for each portrait the data does not know yet. `saved` are the unit ids in the
 * save file: a stand-in on a team stays even while the picture folder is missing.
 */
export function buildUnits(portraits: readonly string[], saved: readonly string[] = []): AppUnit[] {
  const available = new Set(portraits);
  const known = new Set(roster.map((u) => u.gameId));
  const show = (unit: BrownDust2Unit, isNew: boolean): AppUnit => {
    const kit = kitsByUnit.get(unit.id) ?? null;
    const hasPortrait = unit.gameId !== undefined && available.has(unit.gameId);
    return {
      ...unit,
      element: elementOf(unit.character),
      kit,
      sp: kit?.sp ?? null,
      portrait: hasPortrait ? `/portraits/${unit.gameId ?? ''}.png` : null,
      isNew,
    };
  };
  const savedStandIns = saved.flatMap((id) => STAND_IN.exec(id)?.[1] ?? []);
  const fresh = [...new Set([...portraits, ...savedStandIns])]
    .filter((id) => !known.has(id))
    .map((id) => show(unitForNewPortrait(id, roster), true));
  return [...fresh, ...roster.map((u) => show(u, false))];
}

export const elementOfUnit = (unit: AppUnit) => (unit.element === null ? null : ELEMENTS[unit.element]);

const plain = (text: string): string =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

/** Units whose character and costume hold every word typed, in any order: "rou cat" finds Rou (Stray Cat). */
export function search(units: readonly AppUnit[], query: string): AppUnit[] {
  const words = plain(query).split(' ').filter(Boolean);
  return units.filter((u) => {
    const name = plain(`${u.character} ${u.costume}`);
    return words.every((word) => name.includes(word));
  });
}

export const savedUnitIds = (save: Save): string[] => [
  ...save.owned,
  ...save.teams.flatMap((t) => t.slots.map((s) => s.unitId)),
];

/**
 * Fits a save to the units that exist now. A stand-in whose costume has since been named becomes that costume. Anything
 * nobody knows any more is left out and listed in `lost`, so the page can say so.
 */
export function fitSave(save: Save, units: readonly AppUnit[]): { save: Save; lost: string[] } {
  const ids = new Set(units.map((u) => u.id));
  const byGameId = new Map(units.map((u) => [u.gameId, u.id]));
  const lost = new Set<string>();
  const now = (id: string): string[] => {
    const next = ids.has(id) ? id : byGameId.get(STAND_IN.exec(id)?.[1]);
    if (next === undefined) lost.add(id);
    return next === undefined ? [] : [next];
  };
  const teams = save.teams.map((team) => ({
    ...team,
    slots: team.slots.flatMap((slot) => now(slot.unitId).map((unitId) => ({ ...slot, unitId }))),
    held: team.held.flatMap(now),
  }));
  return { save: { ...save, owned: [...new Set(save.owned.flatMap(now))], teams }, lost: [...lost] };
}
