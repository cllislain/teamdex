import { slugify } from '@teamdex/core';
import { z } from 'zod';
import file from '../../../data/brown-dust-2/lineups.json' with { type: 'json' };

const schema = z.object({
  source: z.object({ title: z.string(), url: z.url(), checked: z.string() }),
  lineups: z.array(
    z.object({
      id: z.string(),
      name: z.string().min(1),
      kind: z.enum(['physical', 'magic']),
      /** SP the first turn costs with every skill potential open. */
      opening: z.number().int(),
      /** In action order. */
      members: z
        .array(
          z.object({
            character: z.string(),
            costume: z.string(),
            level: z.number().int().min(0).max(5),
            burst: z.number().int().min(0).max(3),
          }),
        )
        .length(5),
    }),
  ),
});
const data = schema.parse(file);

export interface Lineup {
  readonly id: string;
  readonly name: string;
  readonly kind: 'physical' | 'magic';
  readonly opening: number;
  readonly members: readonly { readonly unitId: string; readonly level: number; readonly burst: number }[];
}

/** Teams other people run in PvE, with the costume levels they list. */
export const lineups: readonly Lineup[] = data.lineups.map(({ members, ...rest }) => ({
  ...rest,
  members: members.map((m) => ({ unitId: slugify(`${m.character} ${m.costume}`), level: m.level, burst: m.burst })),
}));
export const lineupSource = data.source;
