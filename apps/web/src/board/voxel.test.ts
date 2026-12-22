import { roster } from '@teamdex/game-brown-dust-2';
import { describe, expect, it } from 'vitest';
import { baseGeometry, nameGeometry, word } from './voxel.ts';

/** The solid volume inside a closed mesh. It is only right, and positive, when every face looks outwards. */
function volume(geometry: ReturnType<typeof baseGeometry>): number {
  const at = geometry.getAttribute('position');
  const index = [...(geometry.getIndex()?.array ?? [])];
  let total = 0;
  for (let i = 0; i < index.length; i += 3) {
    const [a = 0, b = 0, c = 0] = index.slice(i, i + 3);
    const [ax, ay, az, bx, by, bz, cx, cy, cz] = [a, b, c].flatMap((v) => [at.getX(v), at.getY(v), at.getZ(v)]) as [
      number,
      number,
      number,
      number,
      number,
      number,
      number,
      number,
      number,
    ];
    total += (ax * (by * cz - bz * cy) - ay * (bx * cz - bz * cx) + az * (bx * cy - by * cx)) / 6;
  }
  return total;
}

describe('voxels', () => {
  it('can write every character in the roster', () => {
    const missing = roster.filter((u) => word(u.character)[0]?.length === 0).map((u) => u.character);
    expect(missing).toEqual([]);
    const odd = roster.filter((u) => /[^A-Z0-9 \-'.:]/i.test(u.character)).map((u) => u.character);
    expect(odd).toEqual([]);
  });

  it('trims letters and keeps one column between them', () => {
    expect(word('II').map((row) => row.length)).toEqual([7, 7, 7, 7, 7, 7, 7]);
  });

  it('builds closed shapes that face outwards, so nothing shows inside out', () => {
    const tyr = roster.find((u) => u.id === 'tyr-starlight-guardian');
    expect(volume(baseGeometry('#2f9be0', 5, '#35d07f'))).toBeGreaterThan(0.03);
    expect(volume(nameGeometry('Tyr', tyr?.emblem ?? [], '#2f9be0'))).toBeGreaterThan(0);
  });

  it('adds a stud for each SP and a gem for the element', () => {
    const size = (sp: number | null, gem: string | null) =>
      baseGeometry('#2f9be0', sp, gem).getAttribute('position').count;
    expect(size(3, null)).toBeGreaterThan(size(2, null));
    expect(size(null, '#35d07f')).toBeGreaterThan(size(null, null));
    expect(size(null, null)).toBe(size(0, null));
  });
});
