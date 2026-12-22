import { describe, expect, it } from 'vitest';
import { assignObjects, identity, type ObjectRule } from './looks.ts';

const hueOf = (hex: string): number => {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const max = Math.max(r, g, b);
  const d = max - Math.min(r, g, b);
  const h = max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return h * 60;
};

describe('identity', () => {
  it('always gives the same name the same look', () => {
    expect(identity('Ava')).toEqual(identity('Ava'));
    expect(identity('Ava')).not.toEqual(identity('Bo'));
  });

  it('gives a valid colour away from the green of the mat, whatever the name', () => {
    for (let i = 0; i < 500; i++) {
      const { tint } = identity(`Hero ${i}`);
      expect(tint).toMatch(/^#[0-9a-f]{6}$/);
      const hue = hueOf(tint);
      expect(hue < 107 || hue > 170, `${tint} has hue ${hue}`).toBe(true);
    }
  });

  it('draws a mirrored 7x7 emblem', () => {
    const { emblem } = identity('Ava');
    expect(emblem).toHaveLength(7);
    for (const row of emblem) expect(row).toEqual([...row].reverse());
  });
});

describe('assignObjects', () => {
  const rules: ObjectRule[] = [
    [/winter bunny/i, 'snowman'],
    [/bunny/i, 'bunny'],
  ];
  const unit = (id: string, groupId: string, costume: string) => ({ id, groupId, costume });

  it('uses the first rule that fits, and null when none does', () => {
    const out = assignObjects(
      [unit('1', 'ava', 'Winter Bunny'), unit('2', 'bo', 'Shadow BUNNY'), unit('3', 'cy', 'Void')],
      rules,
    );
    expect([...out.values()]).toEqual(['snowman', 'bunny', null]);
  });

  it('never shows one character with the same object twice', () => {
    const out = assignObjects(
      [unit('1', 'ava', 'Red Bunny'), unit('2', 'ava', 'Blue Bunny'), unit('3', 'bo', 'Bunny')],
      rules,
    );
    expect([...out.values()]).toEqual(['bunny', null, 'bunny']);
  });
});
