import { ELEMENTS, type Element } from '@teamdex/game-brown-dust-2';
import { BUFF_SIGNS } from '../src/buff-signs.ts';
import { PLACE_IDS, placePicture } from './places.ts';
import { buffSign, elementSign, emblem } from './signs.ts';

/** Every picture of the web edition, by file name. All of them are drawn here, so the site holds nothing of the game's. */
export function drawnPictures(): ReadonlyMap<string, string> {
  const files = new Map<string, string>();
  for (const id of PLACE_IDS) files.set(`pictures/place/${id}.svg`, placePicture(id));
  for (const element of Object.keys(ELEMENTS) as Element[]) {
    files.set(`pictures/element/${ELEMENTS[element].picture}.svg`, elementSign(element));
    files.set(`pictures/emblem/${ELEMENTS[element].emblem}.svg`, emblem(element));
  }
  for (const [id, number] of Object.entries(BUFF_SIGNS)) files.set(`pictures/buff/${number}.svg`, buffSign(id));
  return files;
}
