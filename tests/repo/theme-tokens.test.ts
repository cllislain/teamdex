import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const css = await readFile(join(import.meta.dirname, '../../apps/web/src/styles.css'), 'utf8');
const block = (start: string): string => {
  const from = css.indexOf(start);
  return css.slice(from, css.indexOf('}', from));
};
const light = block(':root {');
const shared = block(':root {\n  /* The colours of plastic');
const dark = block(":root[data-theme='dark'] {");
const token = (name: string, theme: string): string =>
  new RegExp(`--${name}: (#[0-9a-f]{6})`).exec(theme)?.[1] ??
  new RegExp(`--${name}: (#[0-9a-f]{6})`).exec(light)?.[1] ??
  new RegExp(`--${name}: (#[0-9a-f]{6})`).exec(shared)?.[1] ??
  '';

/** WCAG contrast between two colours, 1 to 21. */
function contrast(a: string, b: string): number {
  const luminance = (hex: string) => {
    const [r = 0, g = 0, bl = 0] = [1, 3, 5].map((i) => {
      const v = parseInt(hex.slice(i, i + 2), 16) / 255;
      return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [hi = 0, lo = 0] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

describe('theme', () => {
  it('uses colours only through tokens, unless a line says why not', () => {
    const rest = css.replace(light, '').replace(dark, '').replace(shared, '');
    const loose = rest
      .split('\n')
      .filter((l) => /#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(|: transparent/i.test(l) && !l.includes('theme-ok:'));
    expect(loose).toEqual([]);
  });

  it.each([
    ['text', 'panel'],
    ['text', 'raised'],
    ['muted', 'panel'],
    ['muted', 'raised'],
    ['text', 'field'],
    ['muted', 'field'],
    ['bad', 'panel'],
    ['good', 'panel'],
    ['good', 'raised'],
    ['fire', 'panel'],
    ['fire', 'raised'],
    ['water', 'panel'],
    ['water', 'raised'],
    ['wind', 'panel'],
    ['wind', 'raised'],
    ['light', 'panel'],
    ['light', 'raised'],
    ['dark', 'panel'],
    ['dark', 'raised'],
    ['steel', 'panel'],
    ['steel', 'raised'],
    ['on-accent', 'fire'],
    ['on-accent', 'water'],
    ['on-accent', 'wind'],
    ['on-accent', 'light'],
    ['on-accent', 'dark'],
    ['on-accent', 'steel'],
    ['on-accent', 'bad'],
    ['text', 'console'],
    ['muted', 'console'],
    ['bad', 'console'],
    ['white', 'shell-fire'],
    ['white', 'shell-water'],
    ['white', 'shell-wind'],
    ['white', 'shell-light'],
    ['white', 'shell-dark'],
    ['white', 'shell-steel'],
    ['white', 'key-database'],
    ['white', 'key-teams'],
    ['white', 'key-daily'],
    ['white', 'key-console'],
    ['white', 'hole'],
    ['white', 'shade'],
  ])('%s on %s is readable in both themes', (text, back) => {
    for (const theme of [light, dark]) {
      expect(contrast(token(text, theme), token(back, theme))).toBeGreaterThanOrEqual(4.5);
    }
  });
});
