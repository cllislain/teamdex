import type { Slot } from './save.ts';
import type { Unit } from './units.ts';

const SPOTS = {
  /** Those who must be hit stand in front. */
  front: ['0,1', '0,2', '0,0', '0,3'],
  /** Those who deal damage stand in the middle. */
  middle: ['1,1', '1,2', '1,0', '1,3', '0,1', '0,2'],
  back: ['2,1', '2,2', '2,0', '2,3', '1,0', '1,3'],
} as const;

const lineOf = (unit: { readonly skill?: Unit['skill'] } | undefined): keyof typeof SPOTS => {
  const skill = unit?.skill;
  if (skill?.before === true || skill?.does.some((d) => /^(?:Taunt|Counters)/.test(d)) === true) return 'front';
  return skill?.attack ? 'middle' : 'back';
};

/** The best free tile for someone who joins, or a taken one when there is none, which then says why not. */
export function spotFor(
  unitId: string,
  units: ReadonlyMap<string, { readonly character: string; readonly skill?: Unit['skill'] }>,
  slots: readonly Slot[],
  field: { readonly rows: number; readonly cols: number },
): { row: number; col: number } {
  // Whoever has another costume here gets that offer instead of a second place.
  const twin = slots.find((s) => units.get(s.unitId)?.character === units.get(unitId)?.character);
  const every = Array.from({ length: field.rows * field.cols }, (_, i) => ({
    row: Math.floor(i / field.cols),
    col: i % field.cols,
  }));
  const liked = [...SPOTS[lineOf(units.get(unitId))], ...Object.values(SPOTS).flat()].map((s) => {
    const [row = 0, col = 0] = s.split(',').map(Number);
    return { row, col };
  });
  const isFree = (t: { row: number; col: number }) => !slots.some((s) => s.row === t.row && s.col === t.col);
  return [...liked, ...every].find(isFree) ?? twin ?? { row: 0, col: 0 };
}

/** Stands a line-up on the usual 3 by 4 board: guards in front, attackers behind them, supporters at the back. */
export function arrange(unitIds: readonly string[], units: ReadonlyMap<string, Unit>): Slot[] {
  const taken = new Set<string>();
  // The last attacker is the one the team works for, so that one picks a place first.
  const picks = new Map<string, string>();
  for (const id of unitIds.toReversed()) {
    const spot = SPOTS[lineOf(units.get(id))].find((s) => !taken.has(s));
    if (spot === undefined) continue;
    taken.add(spot);
    picks.set(id, spot);
  }
  return unitIds.flatMap((unitId) => {
    const [row, col] = (picks.get(unitId) ?? '').split(',').map(Number);
    return row === undefined || col === undefined ? [] : [{ unitId, row, col }];
  });
}
