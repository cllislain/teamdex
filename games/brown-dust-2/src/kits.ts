import { slugify } from '@teamdex/core';
import { z } from 'zod';
import file from '../../../data/brown-dust-2/kits.json' with { type: 'json' };

const kitSchema = z.object({
  character: z.string().min(1),
  costume: z.string().min(1),
  /** The costume level these numbers belong to (+0 to +5). */
  level: z.number().int().min(0).max(5),
  does: z.array(z.string().min(1)).min(1),
  /** Buff category ids from the game pack. */
  buffs: z.array(z.string().min(1)),
});

export type Kit = Pick<z.infer<typeof kitSchema>, 'level' | 'does' | 'buffs'>;

/** What a costume's skill does, by unit id. Only costumes somebody has checked are in here. */
export const kitsByUnit: ReadonlyMap<string, Kit> = new Map(
  z
    .object({ kits: z.array(kitSchema) })
    .parse(file)
    .kits.map(({ character, costume, level, does, buffs }) => [
      slugify(`${character} ${costume}`),
      { level, does, buffs },
    ]),
);
