import type { BrownDust2Unit } from './roster.ts';

/**
 * The game id in a portrait's or outfit's file name, or null when it is not a costume a player can field.
 * The last two digits count a character's costumes; 90 and up are skins. Ids starting 05 or 7 are not playable.
 */
const costumeId = (name: RegExp) => (fileName: string) => {
  const id = name.exec(fileName)?.[1];
  if (id === undefined || Number(id.slice(4)) >= 90 || /^(?:05|7)/.test(id)) return null;
  return id;
};
const plainId = (name: RegExp) => (fileName: string) => name.exec(fileName)?.[1] ?? null;

/** The picture sets teamdex shows, where they sit in a copy of the game's files, and how a file name gives its id. */
export const PICTURE_SETS = {
  portrait: { folder: 'ui/illust/illust_inven_char', idOf: costumeId(/^illust_inven_char(\d{6})(?:_\d+)?\.png$/) },
  outfit: { folder: 'ui/icon/icon_costume', idOf: costumeId(/^icon_costume(\d{6})(?:_\d+)?\.png$/) },
  gear: { folder: 'ui/icon/icon_equipment', idOf: plainId(/^icon_equipment(\d+)_\d+\.png$/) },
  element: { folder: 'ui/icon/element', idOf: plainId(/^elementicon(\d)_\d\.png$/) },
  /** Places without anyone in them. */
  place: { folder: 'ui/idcard/bg/background', idOf: plainId(/^bg_idcard_bg_\D*(\d{4})\.png$/) },
  buff: { folder: 'ui/icon/bufficon', idOf: plainId(/^bufficon_(\d+)\.png$/) },
  /** The elements and a few more signs, in plain white. */
  emblem: { folder: 'ui/icon/bufficon', idOf: plainId(/^bufficon_(\d+)_l\.png$/) },
} as const;
export type PictureSet = keyof typeof PICTURE_SETS;
export const pictureSets = Object.keys(PICTURE_SETS) as PictureSet[];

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
  };
}
