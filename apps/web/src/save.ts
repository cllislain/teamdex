import {
  GEAR_GRADES,
  GEAR_SLOTS,
  GEAR_STATS,
  kitsByUnit,
  MAX_GEAR_LEVEL,
  REFINE_RANKS,
  SUBS_PER_PIECE,
} from '@teamdex/game-brown-dust-2';
import { z } from 'zod';

const unitId = z.string().min(1).max(120);

const slotSchema = z.object({
  unitId,
  row: z.number().int().min(0).max(11),
  col: z.number().int().min(0).max(11),
});

const teamFields = {
  id: z.string().min(1).max(60),
  name: z.string().min(1).max(60),
  /** In action order. */
  slots: z.array(slotSchema).max(20),
  /** Units that wait until turn 3. */
  held: z.array(z.string()),
};
const teamSchema = z
  .object({ ...teamFields, modeId: z.string().min(1).max(60) })
  .refine((t) => t.held.every((id) => t.slots.some((s) => s.unitId === id)), {
    error: 'A unit that waits must be on the team.',
    path: ['held'],
  });

/** One piece of gear, as the owner wrote it down. */
const pieceSchema = z.object({
  grade: z.enum(GEAR_GRADES),
  level: z.number().int().min(0).max(MAX_GEAR_LEVEL),
  main: z.enum(GEAR_STATS).nullable(),
  subs: z.array(z.object({ stat: z.enum(GEAR_STATS), rank: z.enum(REFINE_RANKS) }).nullable()).length(SUBS_PER_PIECE),
});

/** Everything teamdex remembers, kept in one file on the owner's PC. Both the page and the server check it. */
export const saveSchema = z
  .object({
    version: z.literal(2),
    /** null follows the system. */
    theme: z.enum(['light', 'dark']).nullable(),
    /** Costumes the owner has, with their level (+0 to +5). */
    owned: z.record(unitId, z.number().int().min(0).max(5)),
    /** Free text per costume. */
    notes: z.record(unitId, z.string().max(4000)),
    /** Per character, one entry per gear slot. */
    gear: z.record(z.string().min(1).max(120), z.array(pieceSchema.nullable()).length(GEAR_SLOTS.length)),
    teams: z.array(teamSchema).min(1).max(200),
    currentId: z.string(),
  })
  .refine((s) => new Set(s.teams.map((t) => t.id)).size === s.teams.length, {
    error: 'Team ids must be unique.',
    path: ['teams'],
  })
  .refine((s) => s.teams.some((t) => t.id === s.currentId), {
    error: 'currentId must name one of the teams.',
    path: ['currentId'],
  });

export type Slot = z.infer<typeof slotSchema>;
export type SavedTeam = z.infer<typeof teamSchema>;
export type GearPiece = z.infer<typeof pieceSchema>;
export type Save = z.infer<typeof saveSchema>;

/** The first kind of save file: owned costumes had no level, and there were no notes, gear or modes. */
const firstSchema = z
  .object({
    version: z.literal(1),
    theme: z.enum(['light', 'dark']).nullable(),
    owned: z.array(unitId),
    teams: z.array(z.object(teamFields)),
    currentId: z.string(),
  })
  .transform((old) => ({
    ...old,
    version: 2 as const,
    owned: Object.fromEntries(old.owned.map((id) => [id, kitsByUnit.get(id)?.level ?? 0])),
    notes: {},
    gear: {},
    teams: old.teams.map((t) => ({ ...t, modeId: 'standard' })),
  }))
  .pipe(saveSchema);

/** Reads any save file there has ever been, as the newest kind. */
export const anySaveSchema = z.union([saveSchema, firstSchema]);

export const newTeam = (id: string, name: string): SavedTeam => ({
  id,
  name,
  modeId: 'standard',
  slots: [],
  held: [],
});

export const emptySave = (): Save => ({
  version: 2,
  theme: null,
  owned: {},
  notes: {},
  gear: {},
  teams: [newTeam('first', 'My team')],
  currentId: 'first',
});

const ids = z.array(z.string().regex(/^\d{1,6}$/));
/** What the page gets when it opens. */
export const startSchema = z.object({
  save: saveSchema.nullable(),
  /** The pictures there are, by set. */
  pictures: z.object({ portrait: ids, outfit: ids, gear: ids, element: ids }),
});
export type Start = z.infer<typeof startSchema>;
