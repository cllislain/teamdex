import { identity } from '@teamdex/core';
import type { BrownDust2Unit } from './roster.ts';

/** Where the portraits sit inside a copy of the game's picture files. */
export const PORTRAIT_FOLDER = ['ui', 'illust', 'illust_inven_char'] as const;

/**
 * The game id in a portrait's file name, or null when it is not a costume a player can field.
 * The last two digits count a character's costumes; 90 and up are skins. Ids starting 05 or 7 are not playable.
 */
export function gameIdOfPortrait(fileName: string): string | null {
  const id = /^illust_inven_char(\d{6})(?:_\d+)?\.png$/.exec(fileName)?.[1];
  if (id === undefined || Number(id.slice(4)) >= 90 || /^(?:05|7)/.test(id)) return null;
  return id;
}

/**
 * A stand-in for a portrait the data file does not know yet: a known character's new costume, or someone new.
 * Its id is the game id, so it stays the same until the data file names it.
 */
export function unitForNewPortrait(gameId: string, roster: readonly BrownDust2Unit[]): BrownDust2Unit {
  const known = roster.find((u) => u.gameId?.slice(0, 4) === gameId.slice(0, 4));
  const character = known?.character ?? `New ${gameId.slice(0, 4)}`;
  const costume = `New costume ${gameId.slice(4)}`;
  return {
    id: `game-${gameId}`,
    name: `${character} (${costume})`,
    groupId: known?.groupId ?? `new-${gameId.slice(0, 4)}`,
    character,
    costume,
    stars: known?.stars ?? 5,
    gameId,
    ...identity(character),
    object: null,
  };
}
