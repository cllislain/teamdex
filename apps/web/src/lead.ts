import type { SavedTeam } from './save.ts';
import type { Unit } from './units.ts';

/** Who the rest of the team works for: the last one to act who attacks. */
export function leadOf(team: SavedTeam, units: ReadonlyMap<string, Unit>): Unit | undefined {
  const all = team.slots.flatMap((s) => units.get(s.unitId) ?? []);
  return all.findLast((u) => u.skill?.attack) ?? all.at(-1);
}
