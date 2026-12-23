import { slugify } from '@teamdex/core';
import { z } from 'zod';
import file from '../../../data/brown-dust-2/skills.json' with { type: 'json' };

/** A number that stays the same, or its values at +0 and +5, or at every level from +0 to +5. */
const value = z.union([
  z.number(),
  z.tuple([z.number(), z.number()]),
  z.tuple([z.number(), z.number(), z.number(), z.number(), z.number(), z.number()]),
]);
export type Value = z.infer<typeof value>;

const SCALES = ['atk', 'matk', 'hp', 'guard'] as const;
const attackSchema = z.object({
  hits: value,
  percent: value,
  of: z.enum(SCALES),
  kind: z.enum(['fixed', 'pure']).optional(),
  /** Each hit counts once per Bloodfever stack. */
  per: z.literal('bloodfever').optional(),
  /** The percent on the main target. */
  main: value.optional(),
  perTarget: value.optional(),
  /** A different percent while something holds. */
  instead: z
    .object({
      percent: value,
      when: z.enum(['dot', 'bleed', 'vulnerable', 'chains-min', 'chains-max']),
      count: z.number().int().optional(),
    })
    .optional(),
});
const dotSchema = z.object({
  name: z.string(),
  percent: value,
  of: z.enum(SCALES),
  turns: value,
  stacks: z.boolean().optional(),
});
const buffSchema = z.object({
  stat: z.enum([
    'atk',
    'matk',
    'crit-rate',
    'crit-dmg',
    'property',
    'damage',
    'vulnerable',
    'def',
    'mres',
    'chain',
    'sp',
    'sp-hit',
    'sp-turn',
    'cooldown',
    'bloodfever',
  ]),
  value,
  turns: value,
  who: z.enum(['team', 'self', 'next', 'foe']),
  /** Lands after the skill's own attack. */
  after: z.boolean().optional(),
  only: z.string().optional(),
  main: value.optional(),
  chainsMax: z.number().int().optional(),
  chainsMin: z.number().int().optional(),
  max: z.number().int().optional(),
  perDot: z.boolean().optional(),
});

const skillSchema = z.object({
  character: z.string().min(1),
  costume: z.string().min(1),
  skill: z.string().optional(),
  /** Cast before turn 1. */
  before: z.boolean().optional(),
  target: z.enum(['front', 'skip', 'self', 'team', 'field']),
  /** How many chains it adds. */
  chain: z.number().int().optional(),
  /** Which levels the numbers cover: only +5, +0 and +5, or all of them. */
  known: z.enum(['full', 'ends', 'all']),
  /** One line per effect. {30|75} moves with the level. */
  does: z.array(z.string().min(1)).min(1),
  /** The lines at +0, where they differ in more than their numbers. */
  low: z.array(z.string().min(1)).optional(),
  /** Buff category ids from the game pack: what teammates get out of it. */
  gives: z.array(z.string()).optional(),
  attack: attackSchema.optional(),
  dots: z.array(dotSchema).optional(),
  buffs: z.array(buffSchema).optional(),
  /** Where BD2 Guide ranks it among attackers. */
  tier: z.enum(['S', 'A', 'B', 'C']).optional(),
});
export type Skill = z.infer<typeof skillSchema>;
export type SkillAttack = z.infer<typeof attackSchema>;
export type SkillDot = z.infer<typeof dotSchema>;
export type SkillBuff = z.infer<typeof buffSchema>;

const data = z
  .object({ sources: z.array(z.object({ title: z.string(), url: z.url() })), skills: z.array(skillSchema) })
  .parse(file);

/** What a costume's skill does, by unit id. */
export const skillsByUnit: ReadonlyMap<string, Skill> = new Map(
  data.skills.map((s) => [slugify(`${s.character} ${s.costume}`), s]),
);
export const skillSources = data.sources;

export const TARGETS = {
  front: 'First enemy in the way',
  skip: 'Skips the first enemy',
  self: 'Self',
  team: 'Whole team',
  field: 'Battlefield',
} as const;

/** The number at a level. Between two known ends it is a straight line, which is only a guess. */
export function valueAt(v: Value, level: number): number {
  if (typeof v === 'number') return v;
  const at = Math.min(5, Math.max(0, level));
  if (v.length === 2) return Math.round(v[0] + ((v[1] - v[0]) * at) / 5);
  return v[at] ?? v[5];
}

/**
 * A strength (the percent of a hit or a buff) at a level, also where only +5 is known. The costumes with every level listed
 * grow the same way: about 60% at +0 and 8 points more with each upgrade (median of 139 numbers, 2026-12-24).
 */
export function powerAt(skill: Skill, v: Value, level: number): number {
  const value = valueAt(v, level);
  return isGuessed(skill, level) && typeof v === 'number'
    ? value * (0.6 + 0.08 * Math.min(5, Math.max(0, level)))
    : value;
}
/** True when nobody lists this costume below +5, so its strength there is a guess. */
export const isGuessed = (skill: Skill, level: number): boolean => skill.known === 'full' && level < 5;

/** The effect lines at a level. A number nobody has checked at that level shows as a range. */
export function linesAt(skill: Skill, level: number): readonly string[] {
  if (skill.low && level < 3) return skill.low;
  return skill.does.map((line) =>
    line.replace(/\{([^}]+)\}/g, (_, inside: string) => {
      const values = inside.split('|');
      const [low = '', high = ''] = [values[0], values.at(-1)];
      if (values.length === 6) return values[Math.min(level, 5)] ?? high;
      if (level <= 0) return low;
      return level >= 5 ? high : `${low}–${high}`;
    }),
  );
}

/** Which level the lines belong to, in words. */
export function levelNote(skill: Skill, level: number): string {
  if (skill.known === 'all' || (skill.known === 'ends' && (level <= 0 || level >= 5)))
    return `Numbers at +${Math.min(level, 5)}`;
  if (skill.known === 'full') return 'Numbers at +5';
  return `Between +0 and +5; the exact number at +${level} is not listed anywhere yet`;
}
