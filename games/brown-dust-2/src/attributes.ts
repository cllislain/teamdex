import { z } from 'zod';
import file from '../../../data/brown-dust-2/attributes.json' with { type: 'json' };

/** In the game's own order; the number is the one in its element picture's file name. */
export const ELEMENTS = {
  fire: { name: 'Fire', picture: '2' },
  water: { name: 'Water', picture: '1' },
  wind: { name: 'Wind', picture: '3' },
  light: { name: 'Light', picture: '4' },
  dark: { name: 'Dark', picture: '5' },
} as const;
export type Element = keyof typeof ELEMENTS;

export const DAMAGE = { physical: 'Physical', magic: 'Magic' } as const;
export type Damage = keyof typeof DAMAGE;

export const ROLES = { damage: 'Damage', support: 'Support', hp: 'HP damage' } as const;
export type Role = keyof typeof ROLES;

/** Costume levels +0 to +5, then +5 with every potential opened. */
export const LEVELS = ['+0', '+1', '+2', '+3', '+4', '+5', 'Potential'] as const;

const perLevel = z.array(z.number().int().min(0).max(99)).length(LEVELS.length);
const schema = z.object({
  characters: z.record(
    z.string(),
    z.object({
      element: z.enum(['fire', 'water', 'wind', 'light', 'dark']),
      /** Missing where nobody has checked it: most 3 and 4 star characters. */
      damage: z.enum(['physical', 'magic']).optional(),
      role: z.enum(['damage', 'support', 'hp']).optional(),
      /** The number in the file name of the picture of their exclusive gear. */
      gear: z.string().regex(/^\d+$/).optional(),
    }),
  ),
  costumes: z.record(z.string().regex(/^\d{6}$/), z.object({ sp: perLevel, cooldown: perLevel })),
});

const data = schema.parse(file);

export type CharacterAttributes = z.infer<typeof schema>['characters'][string];
export type CostumeNumbers = z.infer<typeof schema>['costumes'][string];

export const attributesOf = (character: string): CharacterAttributes | null => data.characters[character] ?? null;
export const numbersOf = (gameId: string | undefined): CostumeNumbers | null =>
  gameId === undefined ? null : (data.costumes[gameId] ?? null);
export const charactersWithAttributes = Object.keys(data.characters);
