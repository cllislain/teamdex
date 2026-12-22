import { defineGamePack, type GamePackInput } from './pack.ts';
import type { UnitInfo } from './team.ts';

/** A made-up game used by the core's tests, so the core is never tested through a real game. */
export const testPackInput: GamePackInput = {
  id: 'test-game',
  name: 'Test Game',
  version: '1.0.0',
  sources: [{ name: 'Test Wiki', url: 'https://example.org/wiki', license: 'CC BY-SA 4.0' }],
  groupLabel: 'hero',
  uniqueGroups: true,
  modes: [
    { id: 'arena', name: 'Arena', teamSize: 3, battlefield: { rows: 2, cols: 2 } },
    { id: 'raid', name: 'Raid', teamSize: 4 },
  ],
  defaultMode: 'arena',
  buffCategories: [
    { id: 'atk', name: 'ATK' },
    { id: 'shield', name: 'Shield' },
    { id: 'heal', name: 'Heal' },
  ],
};

export const testPack = defineGamePack(testPackInput);

export const testUnits = new Map<string, UnitInfo>(
  [
    { id: 'ava-knight', name: 'Ava (Knight)', groupId: 'ava' },
    { id: 'ava-mage', name: 'Ava (Mage)', groupId: 'ava' },
    { id: 'bo-archer', name: 'Bo (Archer)', groupId: 'bo' },
    { id: 'cy-cleric', name: 'Cy (Cleric)', groupId: 'cy' },
    { id: 'di-rogue', name: 'Di (Rogue)', groupId: 'di' },
  ].map((u) => [u.id, u]),
);
