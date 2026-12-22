import { slugify } from '@teamdex/core';
import {
  attributesOf,
  ELEMENTS,
  kitsByUnit,
  numbersOf,
  roster,
  unitForNewPortrait,
  type BrownDust2Unit,
  type CharacterAttributes,
  type CostumeNumbers,
  type Element,
  type Kit,
} from '@teamdex/game-brown-dust-2';
import type { Save, Start } from './save.ts';

/** A costume as the app shows it. */
export interface Unit extends BrownDust2Unit {
  /** The address of its character's page. */
  readonly slug: string;
  readonly attributes: CharacterAttributes | null;
  readonly numbers: CostumeNumbers | null;
  readonly kit: Kit | null;
  readonly portrait: string | null;
  readonly outfit: string | null;
  /** True when only its picture is known. */
  readonly isNew: boolean;
}

export interface Character {
  readonly name: string;
  readonly slug: string;
  readonly stars: number;
  readonly attributes: CharacterAttributes | null;
  readonly gearPicture: string | null;
  /** Oldest first. */
  readonly costumes: readonly Unit[];
}

const STAND_IN = /^game-(\d{6})$/;

/**
 * Every costume in the data, plus a stand-in for each portrait the data does not know yet. `saved` are the unit ids in the
 * save file: a stand-in on a team stays even while the picture folder is missing.
 */
export function buildUnits(pictures: Start['pictures'], saved: readonly string[] = []): Unit[] {
  const portraits = new Set(pictures.portrait);
  const outfits = new Set(pictures.outfit);
  const known = new Set(roster.map((u) => u.gameId));
  const show = (unit: BrownDust2Unit, isNew: boolean): Unit => {
    const id = unit.gameId ?? '';
    return {
      ...unit,
      slug: slugify(unit.character),
      attributes: attributesOf(unit.character),
      numbers: numbersOf(unit.gameId),
      kit: kitsByUnit.get(unit.id) ?? null,
      portrait: portraits.has(id) ? `/pictures/portrait/${id}.png` : null,
      outfit: outfits.has(id) ? `/pictures/outfit/${id}.png` : null,
      isNew,
    };
  };
  const savedStandIns = saved.flatMap((id) => STAND_IN.exec(id)?.[1] ?? []);
  const fresh = [...new Set([...pictures.portrait, ...savedStandIns])]
    .filter((id) => !known.has(id))
    .map((id) => show(unitForNewPortrait(id, roster), true));
  return [...roster.map((u) => show(u, false)), ...fresh];
}

export function buildCharacters(units: readonly Unit[], pictures: Start['pictures']): Character[] {
  const gear = new Set(pictures.gear);
  const bySlug = new Map<string, Unit[]>();
  for (const unit of units) bySlug.set(unit.slug, [...(bySlug.get(unit.slug) ?? []), unit]);
  return [...bySlug].flatMap(([slug, costumes]) => {
    const [first] = costumes;
    if (!first) return [];
    const { character: name, stars, attributes } = first;
    const id = attributes?.gear;
    const gearPicture = id !== undefined && gear.has(id) ? `/pictures/gear/${id}.png` : null;
    return [{ name, slug, stars, attributes, gearPicture, costumes }];
  });
}

export const elementPicture = (element: Element): string => `/pictures/element/${ELEMENTS[element].picture}.png`;

/** SP at the level the owner has the costume, or at +0 when they do not have it. null while nobody has checked it. */
export const spOf = (unit: Unit, owned: Save['owned']): number | null => unit.numbers?.sp[owned[unit.id] ?? 0] ?? null;

/** The first letters of a name's first two real words: "Adventurer of the Unknown" gives "AU". */
export const initials = (name: string): string =>
  name
    .split(/[\s-]+/)
    .filter((w) => w !== '' && !/^(?:of|the|and|a)$/i.test(w))
    .slice(0, 2)
    .map((w) => w.charAt(0).toUpperCase())
    .join('');

const plain = (text: string): string =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

/** True when the text holds every word typed, in any order: "rou cat" finds "Rou Stray Cat". */
export function matches(query: string, text: string): boolean {
  const name = plain(text);
  return plain(query)
    .split(' ')
    .every((word) => name.includes(word));
}

export const savedUnitIds = (save: Save): string[] => [
  ...Object.keys(save.owned),
  ...Object.keys(save.notes),
  ...save.teams.flatMap((t) => t.slots.map((s) => s.unitId)),
];

/**
 * Fits a save to the units that exist now. A stand-in whose costume has since been named becomes that costume. Anything
 * nobody knows any more is left out and listed in `lost`, so the page can say so.
 */
export function fitSave(save: Save, units: readonly Unit[]): { save: Save; lost: string[] } {
  const ids = new Set(units.map((u) => u.id));
  const byGameId = new Map(units.map((u) => [u.gameId, u.id]));
  const lost = new Set<string>();
  const now = (id: string): string[] => {
    const next = ids.has(id) ? id : byGameId.get(STAND_IN.exec(id)?.[1]);
    if (next === undefined) lost.add(id);
    return next === undefined ? [] : [next];
  };
  const keys = <T>(record: Readonly<Record<string, T>>): Record<string, T> =>
    Object.fromEntries(Object.entries(record).flatMap(([id, value]) => now(id).map((next) => [next, value])));
  const teams = save.teams.map((team) => ({
    ...team,
    slots: team.slots.flatMap((slot) => now(slot.unitId).map((id) => ({ ...slot, unitId: id }))),
    held: team.held.flatMap(now),
  }));
  return { save: { ...save, owned: keys(save.owned), notes: keys(save.notes), teams }, lost: [...lost] };
}
