import { LONGEST } from './desk/windows.ts';
import {
  GEAR_GRADES,
  GEAR_SLOTS,
  GEAR_STATS,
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
  /** Where the team lives: an id from scene/places.ts. Missing until the owner picks one. */
  place: z.string().max(40).optional(),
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

/** A character's numbers from their status screen, for the damage apps. */
const statsSchema = z.object({
  hp: z.number().min(0).max(1e6),
  attack: z.number().min(0).max(1e6),
  critRate: z.number().min(0).max(1000),
  critDamage: z.number().min(0).max(5000),
  property: z.number().min(0).max(1000),
});

const fightSchema = z.object({
  def: z.number().min(0).max(90),
  mres: z.number().min(0).max(90),
  element: z.enum(['fire', 'water', 'wind', 'light', 'dark']).nullable(),
  targets: z.number().int().min(1).max(12),
  lastTurn: z.number().int().min(1).max(19),
  spPerTurn: z.number().int().min(0).max(20),
  spPerBasic: z.number().int().min(0).max(5),
});

const day = z.string().regex(/^\d{4}-\d\d-\d\d$/);
const id = z.string().min(1).max(60);

const windowSchema = z.object({
  /** One window per key: "gear", or "characters/tyr". */
  key: z.string().min(1).max(160),
  /** The address inside the window, filters included. */
  to: z.string().startsWith('/').max(LONGEST),
  x: z.number(),
  y: z.number(),
  w: z.number().min(200).max(10000),
  h: z.number().min(120).max(10000),
  /** Where it is drawn. "free" uses x, y, w and h. */
  place: z.enum(['free', 'full', 'left', 'right']),
  hidden: z.boolean(),
});

export const ACCENTS = ['auto', 'fire', 'water', 'wind', 'light', 'dark', 'steel'] as const;

/** Where an app's window was when it was closed, so it opens there again. */
const spotSchema = z.object({
  x: z.number(),
  y: z.number(),
  w: z.number().min(200).max(10000),
  h: z.number().min(120).max(10000),
  place: z.enum(['free', 'full', 'left', 'right']),
});

const deskSchema = z.object({
  /** auto: the element most of the open team has. */
  accent: z.enum(ACCENTS),
  /** The cartridge labels everything is printed on: light paper, or dark. Missing means paper. */
  labels: z.enum(['paper', 'ink', 'system']).optional(),
  /** How much the 3D home may do. "off" never loads it. */
  scene: z.enum(['full', 'calm', 'off']),
  /** 0 is silent. */
  volume: z.number().int().min(0).max(100),
  /** Unused since the console home came. */
  startup: z.boolean(),
  /** What battle, damage and SP count with: the owner's levels, or +5 for everyone. Missing means his own. */
  levels: z.enum(['mine', 'full']).optional(),
  /** See-through windows. Missing means on. */
  glass: z.boolean().optional(),
  clock24: z.boolean(),
  /** The hour in UTC at which a new game day starts. */
  resetHour: z.number().int().min(0).max(23),
  /** By app. */
  spots: z.record(z.string().max(60), spotSchema).optional(),
  /** By app: many at once, or fewer with more about each. Missing means the app's own choice. */
  views: z.record(z.string().max(60), z.enum(['grid', 'details'])).optional(),
  /** The last news the owner has seen: an id from news.ts. */
  seen: z.string().max(40).optional(),
  /** The apps with a key on the console, in order. Missing means the usual ones. */
  pins: z.array(z.string().max(60)).max(30).optional(),
  /** Bottom to top. */
  windows: z.array(windowSchema).max(40),
});

const parts = {
  /** null follows the system. */
  theme: z.enum(['light', 'dark']).nullable(),
  /** Costumes the owner has, with their level. Kept by My costumes. SP, battle and damage count with it. */
  owned: z.record(unitId, z.number().int().min(0).max(5)),
  /** Free text per costume. */
  notes: z.record(unitId, z.string().max(4000)),
  /** Per character, one entry per gear slot. */
  gear: z.record(z.string().min(1).max(120), z.array(pieceSchema.nullable()).length(GEAR_SLOTS.length)),
  teams: z.array(teamSchema).min(1).max(200),
  currentId: z.string(),
};

/** Everything teamdex remembers, kept in one file on the owner's PC. Both the page and the server check it. */
export const saveSchema = z
  .object({
    version: z.literal(3),
    ...parts,
    /** Costumes with every skill potential open. */
    potentials: z.array(unitId).max(1000),
    /** Character slugs. */
    favourites: z.array(z.string().min(1).max(120)).max(500),
    /** By character slug. */
    stats: z.record(z.string().min(1).max(120), statsSchema),
    fight: fightSchema,
    /** Per team, what a unit does on a turn ("3 tyr-innocent-bunny") when it is not simply its skill. */
    plans: z.record(id, z.record(z.string().max(140), z.enum(['basic', 'skip']))),
    tiers: z
      .array(
        z.object({
          id,
          name: z.string().min(1).max(60),
          rows: z.array(z.object({ name: z.string().max(20), units: z.array(unitId).max(500) })).max(12),
        }),
      )
      .max(50),
    tasks: z
      .array(
        z.object({
          id,
          text: z.string().min(1).max(200),
          every: z.enum(['day', 'week']),
          /** The game day it was last ticked off. */
          done: day.nullable(),
        }),
      )
      .max(100),
    codes: z
      .array(
        z.object({
          code: z.string().min(1).max(40),
          gives: z.string().max(80),
          until: day.nullable(),
          used: z.boolean(),
        }),
      )
      .max(300),
    files: z
      .array(z.object({ id, name: z.string().min(1).max(80), text: z.string().max(20000), changed: z.number() }))
      .max(200),
    /** Pulls, newest first. */
    pulls: z
      .array(
        z.object({
          id,
          on: day,
          draws: z.number().int().min(1).max(2000),
          got: z.array(unitId).max(50),
          about: z.string().max(200),
        }),
      )
      .max(1000),
    /** Deleted teams, newest first. */
    bin: z.array(teamSchema).max(50),
    /** Fewest moves in the memory game. */
    best: z.number().int().min(1).nullable(),
    desk: deskSchema,
  })
  .refine((s) => new Set(s.teams.map((t) => t.id)).size === s.teams.length, {
    error: 'Team ids must be unique.',
    path: ['teams'],
  })
  .refine((s) => s.teams.some((t) => t.id === s.currentId), {
    error: 'currentId must name one of the teams.',
    path: ['currentId'],
  })
  .refine((s) => new Set(s.desk.windows.map((w) => w.key)).size === s.desk.windows.length, {
    error: 'A window can be open once.',
    path: ['desk', 'windows'],
  });

export type Slot = z.infer<typeof slotSchema>;
export type SavedTeam = z.infer<typeof teamSchema>;
export type GearPiece = z.infer<typeof pieceSchema>;
export type Save = z.infer<typeof saveSchema>;
export type Desk = Save['desk'];
export type Spot = z.infer<typeof spotSchema>;
export type SavedWindow = z.infer<typeof windowSchema>;

type Added = Omit<Save, keyof typeof parts | 'version'>;

const TASKS: readonly [text: string, every: 'day' | 'week'][] = [
  ['Spend AP', 'day'],
  ['Daily missions', 'day'],
  ['Mirror Wars', 'day'],
  ['Free shop items', 'day'],
  ['Fiend Hunter', 'week'],
  ['Guild Raid', 'week'],
  ['Last Night', 'week'],
  ['Weekly missions', 'week'],
];

/** Codes that still worked on 2026-12-23, from https://browndust2meta.com/codes/ */
const CODES: readonly (readonly [code: string, gives: string, until: string | null])[] = [
  ['BD2RADIOSANTA', '3 draw tickets', '2027-01-31'],
  ['2026BD2DEC', '3 draw tickets', '2026-12-31'],
  ['BD2RADIOWOLF', '3 draw tickets', '2026-12-31'],
  ['COFFEEWITHMASTER', '600 diamonds', null],
  ['BD2025SUMMER', '5-star recruitment contract', null],
  ['Waiting4legend', 'UR III Venomous Touch', null],
  ['BD22026SUMMER', '100,000 refining powder', null],
  ['SQUARE1000DEKO', '1,000 decoration coins', null],
];

export const TIER_ROWS = ['S', 'A', 'B', 'C', 'D'] as const;

/** What version 3 added, as it is on the first day. */
const fresh = (): Added => ({
  potentials: [],
  favourites: [],
  stats: {},
  fight: { def: 0, mres: 0, element: null, targets: 1, lastTurn: 5, spPerTurn: 0, spPerBasic: 1 },
  plans: {},
  tiers: [{ id: 'mine', name: 'My tier list', rows: TIER_ROWS.map((name) => ({ name, units: [] })) }],
  tasks: TASKS.map(([text, every], i) => ({ id: `task-${i + 1}`, text, every, done: null })),
  codes: CODES.map(([code, gives, until]) => ({ code, gives, until, used: false })),
  files: [],
  pulls: [],
  bin: [],
  best: null,
  desk: {
    accent: 'auto',
    labels: 'paper',
    scene: 'full',
    volume: 0,
    startup: true,
    clock24: false,
    resetHour: 0,
    windows: [],
  },
});

const stand = (id: string, name: string, slots: readonly (readonly [string, number, number])[]): SavedTeam => ({
  id,
  name,
  modeId: 'standard',
  slots: slots.map(([unit, row, col]) => ({ unitId: unit, row, col })),
  held: [],
});
/** https://browndust2meta.com/teams/compositions/valze-dominant-santa-magic-pve/ and the bleed team before it. */
export const VALZE = [
  stand('valze-santa', 'Valze, Dominant Santa', [
    ['teresse-beachside-angel', 2, 1],
    ['helena-b-rank-idol', 2, 2],
    ['elpis-hand-of-salvation', 2, 0],
    ['levia-track-and-field-captain', 1, 1],
    ['valze-dominant-santa', 1, 2],
  ]),
  stand('valze-bleed', 'Valze, Night of Betrayal', [
    ['granhildr-comeback-idol', 0, 1],
    ['teresse-beachside-angel', 2, 1],
    ['diana-adventurer-of-the-unknown', 1, 2],
    ['helena-sunny-inn-hand', 2, 2],
    ['valze-night-of-betrayal', 1, 1],
  ]),
] as const;

const secondSchema = z
  .object({ version: z.literal(2), ...parts })
  .transform((old): Save => ({
    ...old,
    ...fresh(),
    version: 3,
    // The desktop is made for the dark; before, null simply meant nobody had picked a theme.
    theme: old.theme ?? 'dark',
    // The teams the owner plays most, which he asked for by name on 2026-12-23.
    teams: [...old.teams.filter((t) => !VALZE.some((v) => v.id === t.id)), ...VALZE],
    currentId: VALZE[0].id,
  }))
  .pipe(saveSchema);

/** The levels the owner told us for the costumes on his first teams, from before the save file held levels. */
const FIRST_LEVELS: Readonly<Record<string, number>> = {
  'liberta-dark-saintess': 1,
  'rou-red-riding-hood': 1,
  'teresse-beachside-angel': 1,
  'tyr-starlight-guardian': 1,
  'helena-b-rank-idol': 3,
};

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
    owned: Object.fromEntries(old.owned.map((id) => [id, FIRST_LEVELS[id] ?? 0])),
    notes: {},
    gear: {},
    teams: old.teams.map((t) => ({ ...t, modeId: 'standard' })),
  }))
  .pipe(secondSchema);

/** Reads any save file there has ever been, as the newest kind. */
export const anySaveSchema = z.union([saveSchema, secondSchema, firstSchema]);

export const newTeam = (id: string, name: string): SavedTeam => ({
  id,
  name,
  modeId: 'standard',
  slots: [],
  held: [],
});

export const emptySave = (): Save => ({
  version: 3,
  theme: 'dark',
  owned: {},
  notes: {},
  gear: {},
  teams: [newTeam('first', 'My team')],
  currentId: 'first',
  ...fresh(),
});

const ids = z.array(z.string().regex(/^\d{1,6}$/));
/** What the page gets when it opens. */
export const startSchema = z.object({
  save: saveSchema.nullable(),
  /** The pictures there are, by set. */
  pictures: z.object({ portrait: ids, outfit: ids, gear: ids, element: ids, place: ids, buff: ids, emblem: ids }),
});
export type Start = z.infer<typeof startSchema>;
