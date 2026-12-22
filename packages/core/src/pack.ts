import { z } from 'zod';
import type { TeamCheck } from './team.ts';

const slug = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Use lowercase words joined by hyphens.');

const battlefieldSchema = z.object({
  rows: z.number().int().min(1).max(12),
  cols: z.number().int().min(1).max(12),
});

const modeSchema = z.object({
  id: slug,
  name: z.string().min(1),
  teamSize: z.number().int().min(1).max(20),
  battlefield: battlefieldSchema.optional(),
});

const sourceSchema = z.object({
  name: z.string().min(1),
  url: z.url({ protocol: /^https$/ }),
  license: z.string().min(1),
});

const buffCategorySchema = z.object({ id: slug, name: z.string().min(1) });

function duplicates(ids: readonly string[]): string[] {
  return ids.filter((id, i) => ids.indexOf(id) !== i);
}

/** Everything in a game pack except its check functions. Validated when the pack loads. */
export const packDataSchema = z
  .object({
    id: slug,
    name: z.string().min(1),
    version: z.string().regex(/^\d+\.\d+\.\d+$/, 'Use a version like 1.0.0.'),
    sources: z.array(sourceSchema).min(1),
    /** What a unit's group is called in this game, for messages ("character"). */
    groupLabel: z.string().min(1),
    /** When true, a team may hold only one unit per group (one costume per character). */
    uniqueGroups: z.boolean(),
    modes: z.array(modeSchema).min(1),
    defaultMode: slug,
    sharedResource: z.object({ name: z.string().min(1), start: z.number().int().min(0) }).optional(),
    buffCategories: z.array(buffCategorySchema),
  })
  .refine((p) => duplicates(p.modes.map((m) => m.id)).length === 0, {
    error: 'Mode ids must be unique.',
    path: ['modes'],
  })
  .refine((p) => duplicates(p.buffCategories.map((b) => b.id)).length === 0, {
    error: 'Buff category ids must be unique.',
    path: ['buffCategories'],
  })
  .refine((p) => p.modes.some((m) => m.id === p.defaultMode), {
    error: 'defaultMode must name one of the modes.',
    path: ['defaultMode'],
  });

export type PackData = z.infer<typeof packDataSchema>;
export type Mode = PackData['modes'][number];
export type BuffCategory = PackData['buffCategories'][number];

export interface GamePack extends PackData {
  readonly checks: readonly TeamCheck[];
}

export interface GamePackInput extends z.input<typeof packDataSchema> {
  readonly checks?: readonly TeamCheck[];
}

/** Validates a game pack and returns it. Throws with every problem listed when the pack is malformed. */
export function defineGamePack(input: GamePackInput): GamePack {
  const { checks = [], ...data } = input;
  const parsed = packDataSchema.safeParse(data);
  if (!parsed.success) {
    const problems = parsed.error.issues.map((i) => `${i.path.join('.') || '(pack)'}: ${i.message}`);
    throw new Error(`Game pack "${data.id}" is invalid:\n- ${problems.join('\n- ')}`);
  }
  const dupChecks = duplicates(checks.map((c) => c.id));
  if (dupChecks.length > 0) {
    throw new Error(`Game pack "${parsed.data.id}" has duplicate check ids: ${dupChecks.join(', ')}`);
  }
  return { ...parsed.data, checks };
}

export function findMode(pack: GamePack, modeId: string = pack.defaultMode): Mode | undefined {
  return pack.modes.find((m) => m.id === modeId);
}
