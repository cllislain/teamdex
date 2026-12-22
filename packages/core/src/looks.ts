/** A character's own colour and 7x7 emblem. */
export interface Identity {
  /** Hex colour, such as "#d8262f". */
  readonly tint: string;
  /** Seven rows of seven; the right side mirrors the left. */
  readonly emblem: readonly (readonly boolean[])[];
}

function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  h ^= h >>> 15;
  h = Math.imul(h, 2246822507);
  return (h ^ (h >>> 13)) >>> 0;
}

function hex(hue: number, saturation: number, lightness: number): string {
  const channel = (n: number) => {
    const k = (n + hue / 30) % 12;
    const v = lightness - saturation * Math.min(lightness, 1 - lightness) * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    return Math.round(v * 255)
      .toString(16)
      .padStart(2, '0');
  };
  return `#${channel(0)}${channel(8)}${channel(4)}`;
}

const LIGHTNESS = [0.44, 0.52, 0.6] as const;

/**
 * Works out a character's look from the name alone, so it never changes and a new character has one at once.
 * Greens are left out because the pieces stand on a green mat.
 */
export function identity(character: string): Identity {
  const h = hash(character);
  const bits = hash(`${character}!`);
  const hue = (172 + (h % 294)) % 360;
  const tint = hex(hue, 0.62 + ((h >>> 9) % 4) * 0.08, LIGHTNESS[(h >>> 12) % 3] ?? 0.52);
  const emblem = Array.from({ length: 7 }, (_, y) => {
    const half = [0, 1, 2, 3].map((x) => {
      const spine = x === 3 && y > 0 && y < 6;
      return spine || ((bits >>> ((y * 4 + x) % 31)) & 1) === 1;
    });
    return [...half, ...half.slice(0, 3).reverse()];
  });
  return { tint, emblem };
}

/** Which object stands for a costume: the first rule whose words appear in its name. */
export type ObjectRule = readonly [words: RegExp, object: string];

/** The object for each unit, or null when its initials should be shown. One character never shows an object twice. */
export function assignObjects(
  units: readonly { readonly id: string; readonly groupId: string; readonly costume: string }[],
  rules: readonly ObjectRule[],
): Map<string, string | null> {
  const used = new Set<string>();
  const out = new Map<string, string | null>();
  for (const unit of units) {
    const object = rules.find(([words]) => words.test(unit.costume))?.[1] ?? null;
    const key = `${unit.groupId}/${object ?? ''}`;
    out.set(unit.id, object !== null && !used.has(key) ? object : null);
    used.add(key);
  }
  return out;
}
