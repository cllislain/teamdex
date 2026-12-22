import { z } from 'zod';

export const slugify = (text: string): string =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

const entrySchema = z.object({
  character: z.string().min(1),
  costume: z.string().min(1),
  stars: z.number().int().min(1).max(6),
  /** The game's own id for the costume, used to find its picture. */
  gameId: z.string().min(1).optional(),
});

const rosterFileSchema = z.object({
  source: z.object({
    title: z.string().min(1),
    url: z.url({ protocol: /^https$/ }),
    license: z.string().min(1),
    lastEdited: z.iso.date(),
  }),
  units: z.array(entrySchema).min(1),
});

export type RosterSource = z.infer<typeof rosterFileSchema>['source'];

/** One thing a player can field, such as a costume. Its shape also fits `UnitInfo`. */
export interface RosterUnit {
  readonly id: string;
  /** Shown in messages: "Rou (Stray Cat)". */
  readonly name: string;
  readonly groupId: string;
  readonly character: string;
  readonly costume: string;
  readonly stars: number;
  readonly gameId?: string | undefined;
}

/** Checks a roster data file and gives every unit a stable id. Throws when the file is malformed or lists a unit twice. */
export function loadRoster(file: unknown): { source: RosterSource; units: RosterUnit[] } {
  const { source, units } = rosterFileSchema.parse(file);
  const seen = new Set<string>();
  const seenGameIds = new Set<string>();
  return {
    source,
    units: units.map(({ character, costume, stars, gameId }) => {
      const id = slugify(`${character} ${costume}`);
      if (id === '' || seen.has(id)) throw new Error(`The roster lists ${character} (${costume}) twice.`);
      seen.add(id);
      if (gameId !== undefined) {
        if (seenGameIds.has(gameId)) throw new Error(`Two units in the roster share the game id ${gameId}.`);
        seenGameIds.add(gameId);
      }
      return { id, name: `${character} (${costume})`, groupId: slugify(character), character, costume, stars, gameId };
    }),
  };
}
