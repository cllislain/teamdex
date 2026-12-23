import { defineGamePack } from '@teamdex/core';
import { roster, rosterSource } from './roster.ts';

/**
 * Brown Dust 2. Rules checked while building the first team guides:
 * 5 units on a 3x4 grid for most content, 7 on a 5x5 grid in Guild Raid;
 * no two costumes of the same character on one team; SP is a shared pool starting at 15.
 */
export const brownDust2 = defineGamePack({
  id: 'brown-dust-2',
  name: 'Brown Dust 2',
  version: '0.1.0',
  sources: [
    {
      name: 'Brown Dust 2 Wiki',
      url: 'https://browndust2.miraheze.org/wiki/Brown_Dust_2_Wiki',
      license: 'CC BY-SA 4.0',
    },
  ],
  groupLabel: 'character',
  uniqueGroups: true,
  modes: [
    { id: 'standard', name: 'Story and most content', teamSize: 5, battlefield: { rows: 3, cols: 4 } },
    { id: 'guild-raid', name: 'Guild Raid', teamSize: 7, battlefield: { rows: 5, cols: 5 } },
  ],
  defaultMode: 'standard',
  sharedResource: { name: 'SP', start: 15 },
  buffCategories: [
    { id: 'atk', name: 'ATK' },
    { id: 'matk', name: 'M.ATK' },
    { id: 'crit-rate', name: 'Crit rate' },
    { id: 'crit-dmg', name: 'Crit DMG' },
    { id: 'vulnerability', name: 'Vulnerability / amp' },
    { id: 'property-dmg', name: 'Property DMG' },
    { id: 'chain', name: 'Chain stacking' },
    { id: 'shred', name: 'DEF / M.RES shred' },
    { id: 'energy-guard', name: 'Energy Guard' },
    { id: 'heal', name: 'Heal' },
    { id: 'sp', name: 'SP recovery' },
  ],
});

export { roster, rosterSource };
export type { BrownDust2Unit } from './roster.ts';
export { attributesOf, charactersWithAttributes, DAMAGE, ELEMENTS, LEVELS, numbersOf, ROLES } from './attributes.ts';
export type { CharacterAttributes, CostumeNumbers, Damage, Element, Role } from './attributes.ts';
export { GEAR_GRADES, GEAR_SLOTS, GEAR_STATS, MAX_GEAR_LEVEL, REFINE_RANKS, SUBS_PER_PIECE } from './gear.ts';
export { fight, hasAdvantage, hitDamage, multipliers } from './battle.ts';
export type { ActionLog, BattleLog, BattleRules, Choice, Fighter, Foe, HitParts, Stats, TurnLog } from './battle.ts';
export { lineups, lineupSource } from './lineups.ts';
export type { Lineup } from './lineups.ts';
export { isGuessed, levelNote, linesAt, powerAt, skillsByUnit, skillSources, TARGETS, valueAt } from './skills.ts';
export type { Skill, SkillAttack, SkillBuff, SkillDot, Value } from './skills.ts';
export { PICTURE_SETS, pictureSets, unitForNewPortrait } from './pictures.ts';
export type { PictureSet } from './pictures.ts';
