import { assignObjects, identity, loadRoster, type Identity, type RosterUnit } from '@teamdex/core';
import file from '../../../data/brown-dust-2/costumes.json' with { type: 'json' };
import { costumeObjects } from './objects.ts';

export interface BrownDust2Unit extends RosterUnit, Identity {
  /** The object that stands for the costume, or null to show its initials. */
  readonly object: string | null;
}

const { source, units } = loadRoster(file);
const objects = assignObjects(units, costumeObjects);

export const rosterSource = source;

/** Every costume in the data file, each with a look made from its name. */
export const roster: readonly BrownDust2Unit[] = units.map((unit) => ({
  ...unit,
  ...identity(unit.character),
  object: objects.get(unit.id) ?? null,
}));
