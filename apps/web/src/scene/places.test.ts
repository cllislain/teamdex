import { describe, expect, it } from 'vitest';
import { pictureAt, placeOf, PLACES } from './places.ts';

describe('places', () => {
  it('have names and pictures of their own', () => {
    expect(new Set(PLACES.map((p) => p.id)).size).toBe(PLACES.length);
    const pictures = PLACES.flatMap((p) => p.pictures);
    expect(new Set(pictures).size).toBe(pictures.length);
    expect(pictures.filter((id) => !/^\d{4}$/.test(id))).toEqual([]);
  });

  it('follow the choice, then the costume, then the element', () => {
    expect(placeOf('throne', 'valze-dominant-santa', 'dark').id).toBe('throne');
    expect(placeOf(undefined, 'valze-dominant-santa', 'dark').id).toBe('inn');
    expect(placeOf('gone', 'valze-night-of-betrayal', 'dark').id).toBe('archive');
    expect(['hearth', 'coast', 'tavern', 'pumpkin']).toContain(placeOf(undefined, 'lathel-herb-tracker', 'fire').id);
    expect(placeOf(undefined, undefined, undefined).name).not.toBe('');
  });

  it('have the light of the hour', () => {
    const tavern = placeOf('tavern', undefined, undefined);
    expect([7, 17, 22, 3].map((h) => pictureAt(tavern, h))).toEqual(['1008', '1007', '1014', '1014']);
    expect(pictureAt(placeOf('inn', undefined, undefined), 22)).toBe('1010');
  });
});
