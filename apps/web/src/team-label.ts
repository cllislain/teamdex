import { picture } from './edition.ts';
import { findMode } from '@teamdex/core';
import { brownDust2 as pack, ELEMENTS, type Element } from '@teamdex/game-brown-dust-2';
import { leadOf } from './lead.ts';
import type { SavedTeam } from './save.ts';
import type { Back, Label } from './scene/cartridge.ts';
import { pictureAt, placeOf } from './scene/places.ts';
import { turnOne } from './team-rules.ts';
import { spOf, type Unit } from './units.ts';

type Units = ReadonlyMap<string, Unit>;

/** Who the team works for, and the element and place that go with it. */
export function describe(team: SavedTeam, units: Units) {
  const lead = leadOf(team, units);
  const element = lead?.attributes?.element;
  return { lead, element, place: placeOf(team.place, lead?.id, element) };
}

export const turnOneOf = (team: SavedTeam, units: Units) =>
  turnOne(pack, units, team, (id) => {
    const unit = units.get(id);
    return unit ? spOf(unit) : null;
  });

/** What the front of a team's cartridge says. `number` is its place on the shelf. */
export function labelOf(
  team: SavedTeam,
  number: number,
  units: Units,
  shellOf: (element: Element | 'steel') => string,
): Label {
  const { lead, element, place } = describe(team, units);
  const magic = lead?.attributes?.damage === 'magic';
  return {
    title: team.name,
    line: lead ? `${lead.character}, ${magic ? 'magic' : 'physical'}` : 'Empty',
    print: `TEAM PACK ${number}`,
    shell: shellOf(element ?? 'steel'),
    place: picture('place', pictureAt(place, 21)),
    portrait: lead?.portrait ?? null,
    emblem: element ? picture('emblem', ELEMENTS[element].emblem) : null,
  };
}

/** Where everybody stands and when they act, for the back of the cartridge. */
export function backOf(team: SavedTeam, units: Units): Back {
  const { rows, cols } = findMode(pack, team.modeId)?.battlefield ?? { rows: 3, cols: 4 };
  const acting = team.slots.filter((s) => !team.held.includes(s.unitId));
  const sp = turnOneOf(team, units);
  return {
    rows,
    cols,
    foot: `${sp.spent} of ${sp.start} SP on turn 1`,
    members: team.slots.flatMap((slot) => {
      const unit = units.get(slot.unitId);
      if (!unit) return [];
      const { row, col } = slot;
      const cost = `${spOf(unit) ?? '?'} SP`;
      return [{ row, col, turn: acting.indexOf(slot) + 1, name: unit.character, cost, portrait: unit.portrait }];
    }),
  };
}

/** Both sides of the cartridge next to each other, to send to somebody. */
export async function pictureOf(team: SavedTeam, number: number, units: Units): Promise<Blob> {
  const style = getComputedStyle(document.documentElement);
  const label = labelOf(team, number, units, (e) => style.getPropertyValue(`--shell-${e}`).trim());
  // three.js comes with it, so it only loads when he asks.
  const { bothSides } = await import('./scene/cartridge.ts');
  return bothSides(label, backOf(team, units));
}
