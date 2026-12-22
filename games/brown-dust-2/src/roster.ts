import { loadRoster, type RosterUnit } from '@teamdex/core';
import file from '../../../data/brown-dust-2/costumes.json' with { type: 'json' };

export type BrownDust2Unit = RosterUnit;

const { source, units } = loadRoster(file);

export const rosterSource = source;
/** Every costume in the data file, oldest character first. */
export const roster: readonly BrownDust2Unit[] = units;
