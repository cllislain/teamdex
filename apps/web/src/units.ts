import { picture } from './edition.ts';
import { slugify } from '@teamdex/core';
import {
  attributesOf,
  ELEMENTS,
  numbersOf,
  roster,
  skillsByUnit,
  unitForNewPortrait,
  type BrownDust2Unit,
  type CharacterAttributes,
  type CostumeNumbers,
  type Element,
  type Skill,
} from '@teamdex/game-brown-dust-2';
import type { Save, SavedTeam, Start } from './save.ts';

/** A costume as the app shows it. */
export interface Unit extends BrownDust2Unit {
  /** The address of its character's page. */
  readonly slug: string;
  readonly attributes: CharacterAttributes | null;
  readonly numbers: CostumeNumbers | null;
  readonly skill: Skill | null;
  readonly portrait: string | null;
  readonly outfit: string | null;
  /** True when only its picture is known. */
  readonly isNew: boolean;
  /** The upgrade everything counts with: the owner's own, or +5. */
  readonly level: number;
  /** Whether its skill potentials count as open. */
  readonly open: boolean;
  /** On the owner's list. */
  readonly mine: boolean;
}

/** The best a costume can be: +5 with every potential open. What the owner has not listed counts like this. */
export const FULL = 5;
const BEST = { level: FULL, open: true, mine: false } as const;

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
      skill: skillsByUnit.get(unit.id) ?? null,
      portrait: portraits.has(id) ? `/pictures/portrait/${id}.png` : null,
      outfit: outfits.has(id) ? `/pictures/outfit/${id}.png` : null,
      isNew,
      ...BEST,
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

/** Gives every costume the level the owner wrote down. `desk.levels` can ask for +5 everywhere instead. */
export function withLevels(units: readonly Unit[], { owned, potentials, desk }: Save): readonly Unit[] {
  const opened = new Set(potentials);
  return units.map((u) => {
    const level = Object.hasOwn(owned, u.id) ? owned[u.id] : undefined;
    if (level === undefined) return u;
    return desk.levels === 'full' ? { ...u, mine: true } : { ...u, level, open: opened.has(u.id), mine: true };
  });
}

export const elementPicture = (element: Element): string => picture('element', ELEMENTS[element].picture);

/** SP or cooldown at some level. Open potentials take off what they take off at +5. */
function numberAt(list: readonly number[] | undefined, level: number, open: boolean): number | null {
  const value = list?.[level];
  if (!list || value === undefined) return null;
  return open ? Math.max(0, value - ((list[5] ?? 0) - (list[6] ?? 0))) : value;
}
export const spOf = (unit: Unit): number | null => numberAt(unit.numbers?.sp ?? undefined, unit.level, unit.open);
export const cooldownOf = (unit: Unit): number | null =>
  numberAt(unit.numbers?.cooldown ?? undefined, unit.level, unit.open);

/** The first letters of a name's first two real words: "Adventurer of the Unknown" gives "AU". */
export const initials = (name: string): string =>
  name
    .split(/[\s-]+/)
    .filter((w) => w !== '' && !/^(?:of|the|and|a)$/i.test(w))
    .slice(0, 2)
    .map((w) => w.charAt(0).toUpperCase())
    .join('');

export const plain = (text: string): string =>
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
  ...save.potentials,
  ...[...save.teams, ...save.bin].flatMap((t) => t.slots.map((s) => s.unitId)),
  ...save.tiers.flatMap((t) => t.rows.flatMap((r) => r.units)),
  ...save.pulls.flatMap((p) => p.got),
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
  const team = (t: SavedTeam): SavedTeam => ({
    ...t,
    slots: t.slots.flatMap((slot) => now(slot.unitId).map((id) => ({ ...slot, unitId: id }))),
    held: t.held.flatMap(now),
  });
  return {
    save: {
      ...save,
      owned: keys(save.owned),
      notes: keys(save.notes),
      potentials: save.potentials.flatMap(now),
      teams: save.teams.map(team),
      bin: save.bin.map(team),
      tiers: save.tiers.map((t) => ({ ...t, rows: t.rows.map((r) => ({ ...r, units: r.units.flatMap(now) })) })),
      pulls: save.pulls.map((p) => ({ ...p, got: p.got.flatMap(now) })),
    },
    lost: [...lost],
  };
}
