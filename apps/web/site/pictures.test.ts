import { brownDust2 as pack } from '@teamdex/game-brown-dust-2';
import { describe, expect, it } from 'vitest';
import { BUFF_SIGNS } from '../src/buff-signs.ts';
import { PLACES } from '../src/scene/places.ts';
import { drawnPictures } from './pictures.ts';

describe('our own pictures', () => {
  const files = drawnPictures();
  it('has every place and sign the app asks for', () => {
    for (const id of PLACES.flatMap((p) => p.pictures)) expect(files.has(`pictures/place/${id}.svg`), id).toBe(true);
    for (const { id } of pack.buffCategories)
      expect(files.has(`pictures/buff/${BUFF_SIGNS[id] ?? ''}.svg`), id).toBe(true);
  });
  it('is only drawings: no scripts, links or pictures inside', () => {
    const start = '<svg xmlns="http://www.w3.org/2000/svg" ';
    for (const [name, svg] of files) {
      expect(svg.startsWith(start), name).toBe(true);
      expect(svg.slice(start.length), name).not.toMatch(/<script|<image|href|data:|https?:|NaN|undefined/);
    }
  });
  it('draws the same every time', () => {
    expect(drawnPictures()).toEqual(files);
  });
});
