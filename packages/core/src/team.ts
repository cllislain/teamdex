import { findMode, type GamePack, type Mode } from './pack.ts';

export interface Position {
  readonly row: number;
  readonly col: number;
}

export interface TeamSlot {
  readonly unitId: string;
  readonly position?: Position;
}

/** A team. The order of `slots` is the action order. */
export interface Team {
  readonly modeId?: string;
  readonly slots: readonly TeamSlot[];
}

/** What the core needs to know about a unit (in Brown Dust 2, a costume). */
export interface UnitInfo {
  readonly id: string;
  readonly name: string;
  /** The unit's group (in Brown Dust 2, the character a costume belongs to). */
  readonly groupId: string;
}

export type Severity = 'error' | 'warning';

export interface Issue {
  readonly code: string;
  readonly severity: Severity;
  readonly message: string;
  readonly unitIds: readonly string[];
}

export interface CheckContext {
  readonly pack: GamePack;
  readonly mode: Mode;
  readonly team: Team;
  readonly units: ReadonlyMap<string, UnitInfo>;
}

/** A game-specific rule, supplied by a game pack. */
export interface TeamCheck {
  readonly id: string;
  readonly run: (ctx: CheckContext) => readonly Issue[];
}

const issue = (code: string, severity: Severity, message: string, unitIds: readonly string[] = []): Issue => ({
  code,
  severity,
  message,
  unitIds,
});

/** Checks a team against its mode's rules, then against the pack's own checks. */
export function validateTeam(pack: GamePack, team: Team, units: ReadonlyMap<string, UnitInfo>): Issue[] {
  const mode = findMode(pack, team.modeId);
  if (!mode) return [issue('unknown-mode', 'error', `${pack.name} has no mode called "${String(team.modeId)}".`)];

  const issues: Issue[] = [];
  const known: UnitInfo[] = [];
  for (const slot of team.slots) {
    const unit = units.get(slot.unitId);
    if (unit) known.push(unit);
    else issues.push(issue('unknown-unit', 'error', `"${slot.unitId}" is not a known unit.`, [slot.unitId]));
  }

  if (team.slots.length > mode.teamSize) {
    issues.push(
      issue(
        'too-many-units',
        'error',
        `${mode.name} allows ${mode.teamSize} units; this team has ${team.slots.length}.`,
      ),
    );
  }

  const seenUnits = new Set<string>();
  const seenGroups = new Map<string, UnitInfo>();
  for (const unit of known) {
    if (seenUnits.has(unit.id)) {
      issues.push(issue('duplicate-unit', 'error', `${unit.name} is on the team twice.`, [unit.id]));
      continue;
    }
    seenUnits.add(unit.id);
    const other = seenGroups.get(unit.groupId);
    if (pack.uniqueGroups && other) {
      issues.push(
        issue(
          'duplicate-group',
          'error',
          `${other.name} and ${unit.name} are the same ${pack.groupLabel}; a team can have only one.`,
          [other.id, unit.id],
        ),
      );
    } else if (!other) {
      seenGroups.set(unit.groupId, unit);
    }
  }

  const field = mode.battlefield;
  if (field) {
    const tiles = new Map<string, string>();
    for (const slot of team.slots) {
      const name = units.get(slot.unitId)?.name ?? slot.unitId;
      const pos = slot.position;
      if (!pos) {
        issues.push(issue('unplaced', 'warning', `${name} has no tile yet.`, [slot.unitId]));
        continue;
      }
      const inside =
        Number.isInteger(pos.row) &&
        Number.isInteger(pos.col) &&
        pos.row >= 0 &&
        pos.col >= 0 &&
        pos.row < field.rows &&
        pos.col < field.cols;
      if (!inside) {
        issues.push(
          issue('off-battlefield', 'error', `${name} is outside the ${field.rows}x${field.cols} battlefield.`, [
            slot.unitId,
          ]),
        );
        continue;
      }
      const key = `${pos.row},${pos.col}`;
      const taken = tiles.get(key);
      if (taken !== undefined) {
        const takenName = units.get(taken)?.name ?? taken;
        issues.push(
          issue('shared-tile', 'error', `${takenName} and ${name} are on the same tile.`, [taken, slot.unitId]),
        );
      } else {
        tiles.set(key, slot.unitId);
      }
    }
  }

  const ctx: CheckContext = { pack, mode, team, units };
  for (const check of pack.checks) issues.push(...check.run(ctx));
  return issues;
}
