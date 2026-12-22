import { z } from 'zod';

const slotSchema = z.object({
  unitId: z.string().min(1).max(120),
  row: z.number().int().min(0).max(11),
  col: z.number().int().min(0).max(11),
});

const teamSchema = z
  .object({
    id: z.string().min(1).max(60),
    name: z.string().min(1).max(60),
    /** In action order. */
    slots: z.array(slotSchema).max(20),
    /** Units that wait until turn 3. */
    held: z.array(z.string()),
  })
  .refine((t) => t.held.every((id) => t.slots.some((s) => s.unitId === id)), {
    error: 'A unit that waits must be on the team.',
    path: ['held'],
  });

/** Everything teamdex remembers, kept in one file on the owner's PC. Both the page and the server check it. */
export const saveSchema = z
  .object({
    version: z.literal(1),
    /** null follows the system. */
    theme: z.enum(['light', 'dark']).nullable(),
    owned: z.array(z.string().min(1).max(120)).max(2000),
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
export type Save = z.infer<typeof saveSchema>;

export const newTeam = (id: string, name: string): SavedTeam => ({ id, name, slots: [], held: [] });

export const emptySave = (): Save => ({
  version: 1,
  theme: null,
  owned: [],
  teams: [newTeam('first', 'My team')],
  currentId: 'first',
});

/** What the page gets when it opens. */
export const startSchema = z.object({ save: saveSchema.nullable(), portraits: z.array(z.string().regex(/^\d{6}$/)) });
export type Start = z.infer<typeof startSchema>;
