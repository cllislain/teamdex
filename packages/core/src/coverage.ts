import type { GamePack } from './pack.ts';
import type { Team } from './team.ts';

export interface CategoryCoverage {
  readonly categoryId: string;
  readonly name: string;
  /** Ids of the team's units that provide this category, in action order. */
  readonly providers: readonly string[];
}

export interface Coverage {
  readonly covered: readonly CategoryCoverage[];
  readonly gaps: readonly CategoryCoverage[];
}

/**
 * Which of the pack's buff categories a team covers, and which are gaps.
 * `buffsByUnit` maps a unit id to the category ids its skill provides.
 */
export function buffCoverage(
  pack: GamePack,
  team: Team,
  buffsByUnit: ReadonlyMap<string, readonly string[]>,
): Coverage {
  const rows = pack.buffCategories.map((category) => ({
    categoryId: category.id,
    name: category.name,
    providers: team.slots.map((s) => s.unitId).filter((id) => buffsByUnit.get(id)?.includes(category.id)),
  }));
  return {
    covered: rows.filter((r) => r.providers.length > 0),
    gaps: rows.filter((r) => r.providers.length === 0),
  };
}
