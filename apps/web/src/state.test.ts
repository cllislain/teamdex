import { brownDust2, lineups } from '@teamdex/game-brown-dust-2';
import { describe, expect, it } from 'vitest';
import { close, moveTo, open } from './desk/windows.ts';
import { arrange } from './formation.ts';
import { anySaveSchema, emptySave, saveSchema, VALZE as VALZE_TEAMS, type GearPiece, type Save } from './save.ts';
import { createReducer, currentTeam, initialState, onlyWindowsMoved, type Action, type State } from './state.ts';
import { turnOne } from './team-rules.ts';
import { buildUnits, spOf } from './units.ts';

const units = new Map(
  buildUnits({ portrait: [], outfit: [], gear: [], element: [], place: [], buff: [], emblem: [] }).map((u) => [
    u.id,
    u,
  ]),
);
const reduce = createReducer(brownDust2, units);
const LIBERTA = 'liberta-dark-saintess';
const ROU = 'rou-red-riding-hood';
const CAT = 'rou-stray-cat';
const TERESSE = 'teresse-beachside-angel';
const BLADE = 'blade-young-lady';
const TYR = 'tyr-starlight-guardian';
const DARIAN = 'darian-prophetic-dream';

const nuke: Save = {
  ...emptySave(),
  teams: [
    {
      id: 'nuke',
      name: 'Physical nuke',
      modeId: 'standard',
      slots: [
        { unitId: LIBERTA, row: 2, col: 1 },
        { unitId: ROU, row: 2, col: 2 },
        { unitId: TERESSE, row: 0, col: 1 },
        { unitId: BLADE, row: 1, col: 2 },
        { unitId: TYR, row: 1, col: 1 },
      ],
      held: [],
    },
  ],
  currentId: 'nuke',
};
/** Runs actions and checks after each that the result could be saved. */
const run = (actions: readonly Action[], from: State = initialState(nuke)): State =>
  actions.reduce((state, action) => {
    const next = reduce(state, action);
    saveSchema.parse(next.save);
    return next;
  }, from);
const team = (s: State) => currentTeam(s.save);
const order = (s: State) => team(s).slots.map((x) => x.unitId);
const where = (s: State, id: string) => {
  const slot = team(s).slots.find((x) => x.unitId === id);
  return slot && `${slot.row},${slot.col}`;
};
const placeAt = (unitId: string, row: number, col: number): Action => ({ type: 'place', unitId, tile: { row, col } });

describe('placing units', () => {
  it('moves to an empty tile and keeps the action order', () => {
    const s = run([placeAt(TYR, 0, 3)]);
    expect(where(s, TYR)).toBe('0,3');
    expect(order(s)).toEqual(order(initialState(nuke)));
  });

  it('trades places when dropped on a teammate', () => {
    const s = run([placeAt(BLADE, 2, 2)]);
    expect([where(s, BLADE), where(s, ROU)]).toEqual(['2,2', '1,2']);
  });

  it('takes the place of someone when it comes from the list, order and all', () => {
    const s = run([{ type: 'hold', unitId: TYR }, placeAt(DARIAN, 1, 1)]);
    expect(where(s, TYR)).toBeUndefined();
    expect(order(s).at(-1)).toBe(DARIAN);
    expect(team(s).held).toEqual([]);
  });

  it('refuses a sixth unit and says what to do', () => {
    const s = run([placeAt(DARIAN, 0, 0)]);
    expect(where(s, DARIAN)).toBeUndefined();
    expect(s.note?.text).toBe('The team is full. Drop Darian on someone to swap them.');
    expect(s.past).toEqual([]);
  });

  it('refuses a second costume of one character and offers the swap', () => {
    const s = run([{ type: 'take-off', unitId: TYR }, placeAt(CAT, 0, 0)]);
    expect(s.note?.text).toBe('Rou is already here as Red Riding Hood.');
    const fix = s.note?.fix;
    expect(fix?.label).toBe('Swap to Stray Cat');
    const swapped = run(fix ? [{ type: 'place', unitId: fix.unitId, tile: fix.tile }] : [], s);
    expect([where(swapped, CAT), where(swapped, ROU)]).toEqual(['2,2', undefined]);
  });

  it('refuses a tile outside the battlefield', () => {
    expect(run([placeAt(TYR, 5, 0)]).note?.text).toMatch(/outside/);
  });
});

describe('order, holding and undo', () => {
  it('moves one step and stops at the ends', () => {
    expect(order(run([{ type: 'reorder', unitId: ROU, by: -1 }]))[0]).toBe(ROU);
    const s = run([{ type: 'reorder', unitId: LIBERTA, by: -1 }]);
    expect(order(s)[0]).toBe(LIBERTA);
    expect(s.past).toEqual([]);
  });

  it('undoes one change at a time, back to the start', () => {
    const s = run([
      { type: 'take-off', unitId: ROU },
      placeAt(CAT, 2, 2),
      { type: 'undo' },
      { type: 'undo' },
      { type: 'undo' },
    ]);
    expect(s.save).toEqual(nuke);
  });

  it('forgets who waited once they leave the team', () => {
    expect(
      team(
        run([
          { type: 'hold', unitId: TYR },
          { type: 'take-off', unitId: TYR },
        ]),
      ).held,
    ).toEqual([]);
  });
});

describe('turn 1', () => {
  const cost = (s: State) =>
    turnOne(brownDust2, units, team(s), (id) => {
      const unit = units.get(id);
      return unit ? spOf(unit) : null;
    });

  it('counts everyone at +5 with their potentials', () => {
    expect(cost(run([]))).toMatchObject({ spent: 13, start: 15, short: 0, holdBack: null });
  });

  it('finds a shortage and who to hold back', () => {
    const bleed = VALZE_TEAMS[1];
    const s = initialState({ ...nuke, teams: [bleed], currentId: bleed.id });
    const valze = 'valze-night-of-betrayal';
    expect(cost(s)).toMatchObject({ spent: 17, start: 15, short: 2, holdBack: { id: valze } });
    expect(cost(run([{ type: 'hold', unitId: valze }], s))).toMatchObject({ short: 0, holdBack: null });
  });

  it('names the units whose cost is not known instead of counting them as free', () => {
    const wiggle = 'wiggle-bomb-fanatic';
    const s = run([{ type: 'take-off', unitId: ROU }, placeAt(wiggle, 2, 2)]);
    expect(cost(s).unknown.map((u) => u.id)).toEqual([wiggle]);
  });
});

describe('several teams', () => {
  it('adds, renames and switches without mixing them up', () => {
    const s = run([
      { type: 'new-team', id: 'b' },
      { type: 'rename-team', name: '  Magic  ' },
      placeAt(TYR, 0, 0),
      { type: 'switch-team', id: 'nuke' },
    ]);
    expect(s.save.teams.map((t) => [t.name, t.slots.length])).toEqual([
      ['Physical nuke', 5],
      ['Magic', 1],
    ]);
    expect(team(s).id).toBe('nuke');
  });

  it('brings a deleted team back with undo', () => {
    const gone = run([{ type: 'delete-team' }]);
    expect(team(gone).slots).toEqual([]);
    expect(run([{ type: 'undo' }], gone).save).toEqual(nuke);
  });

  it('ignores an empty name', () => {
    expect(team(run([{ type: 'rename-team', name: '   ' }])).name).toBe('Physical nuke');
  });
});

describe('picking up, notes, gear and labels', () => {
  it('puts a unit back down when it is picked up twice', () => {
    expect(run([{ type: 'pick-up', unitId: TYR }]).carry).toBe(TYR);
    expect(
      run([
        { type: 'pick-up', unitId: TYR },
        { type: 'pick-up', unitId: TYR },
      ]).carry,
    ).toBeNull();
  });

  it('keeps notes, and drops empty ones', () => {
    expect(run([{ type: 'note', unitId: CAT, text: 'Main' }]).save.notes).toEqual({ [CAT]: 'Main' });
    expect(run([{ type: 'note', unitId: CAT, text: '  ' }]).save.notes).toEqual({});
  });

  it('keeps gear per slot, and drops a character who wears nothing', () => {
    const piece: GearPiece = { grade: 'UR', level: 9, main: 'ATK', subs: [{ stat: 'ATK%', rank: 'S' }, null, null] };
    const on = run([{ type: 'gear', slug: 'tyr', slot: 1, piece }]);
    expect(on.save.gear).toEqual({ tyr: [null, piece, null, null, null] });
    expect(run([{ type: 'gear', slug: 'tyr', slot: 1, piece: null }], on).save.gear).toEqual({});
  });

  it('remembers the labels', () => {
    expect(run([{ type: 'desk', part: { labels: 'ink' } }]).save.desk.labels).toBe('ink');
  });
});

describe('Guild Raid', () => {
  const raid = run([{ type: 'mode', modeId: 'guild-raid' }]);

  it('has room for seven on a bigger board', () => {
    const s = run([placeAt(DARIAN, 4, 4), placeAt('diana-anti-dystopia', 3, 0)], raid);
    expect(team(s).slots).toHaveLength(7);
    expect(run([placeAt('helena-top-idol', 0, 0)], s).note?.text).toMatch(/team is full/);
  });

  it('takes off whoever no longer fits when going back, and Undo returns them', () => {
    const far = run([placeAt(DARIAN, 4, 4), { type: 'hold', unitId: DARIAN }], raid);
    const back = run([{ type: 'mode', modeId: 'standard' }], far);
    expect(order(back)).not.toContain(DARIAN);
    expect(order(run([{ type: 'undo' }], back))).toContain(DARIAN);
  });
});

describe('the desktop', () => {
  it('puts a deleted team in the bin, and brings it back with its own name', () => {
    const gone = run([{ type: 'delete-team' }]);
    expect(gone.save.bin.map((t) => t.name)).toEqual(['Physical nuke']);
    const back = run([{ type: 'restore-team', id: 'nuke' }], gone);
    expect(team(back).name).toBe('Physical nuke');
    expect(team(back).slots).toHaveLength(5);
    expect(back.save.bin).toEqual([]);
    expect(run([{ type: 'undo' }], gone).save.bin).toEqual([]);
  });

  it('can bin a team that is not open, and stays where it is', () => {
    const two = run([
      { type: 'new-team', id: 'b' },
      { type: 'delete-team', id: 'nuke' },
    ]);
    expect([team(two).id, two.save.teams.length, two.save.bin[0]?.id]).toEqual(['b', 1, 'nuke']);
    expect(two.note?.undo).toBe(true);
    expect(run([{ type: 'delete-team', id: 'gone' }], two)).toBe(two);
  });

  it('makes teams from a line-up and copies them', () => {
    const slots = [{ unitId: TYR, row: 1, col: 1 }];
    const made = run([{ type: 'new-team', id: 'x', name: 'Physical nuke', slots }]);
    expect(team(made)).toMatchObject({ id: 'x', name: 'Physical nuke 2', slots });
    expect(team(run([{ type: 'copy-team', id: 'y' }], made))).toMatchObject({ name: 'Physical nuke 2 2', slots });
  });

  it('remembers a plan only where it differs from using the skill', () => {
    const basic = run([{ type: 'plan', unitId: TYR, turn: 3, choice: 'basic' }]);
    expect(basic.save.plans).toEqual({ nuke: { [`3 ${TYR}`]: 'basic' } });
    expect(run([{ type: 'plan', unitId: TYR, turn: 3, choice: 'skill' }], basic).save.plans).toEqual({});
  });

  it('gives a team a place of its own', () => {
    expect(team(run([{ type: 'place-team', place: 'throne' }])).place).toBe('throne');
  });

  it('toggles favourites', () => {
    const on = run([{ type: 'favourite', slug: 'valze' }]);
    expect(on.save.favourites).toEqual(['valze']);
    expect(run([{ type: 'favourite', slug: 'valze' }], on).save.favourites).toEqual([]);
  });
});

describe('undo for everything', () => {
  it('takes back a part of the save, and says what happened', () => {
    const gone = run([{ type: 'set', part: { tasks: [], codes: [] }, say: 'Gone.' }]);
    expect([gone.save.tasks, gone.note]).toEqual([[], { text: 'Gone.', undo: true }]);
    expect(run([{ type: 'undo' }], gone).save).toEqual(nuke);
  });

  it('takes back a loaded backup', () => {
    const loaded = run([{ type: 'load', save: emptySave() }]);
    expect(run([{ type: 'undo' }], loaded).save).toEqual(nuke);
  });
});

describe('quick ways', () => {
  it('finds a tile for someone who joins, or says why not', () => {
    const free = run([{ type: 'take-off', unitId: TYR }]);
    const joined = run([{ type: 'join', unitId: DARIAN }], free);
    expect(where(joined, DARIAN)).toBeDefined();
    expect(run([{ type: 'join', unitId: DARIAN }]).note?.text).toMatch(/team is full/);
    expect(run([{ type: 'join', unitId: CAT }], free).note?.fix?.label).toBe('Swap to Stray Cat');
  });

  it('moves a team along the shelf, not off it', () => {
    const two = run([{ type: 'new-team', id: 'b' }]);
    const names = (s: State) => s.save.teams.map((t) => t.id);
    expect(names(run([{ type: 'move-team', id: 'b', by: -1 }], two))).toEqual(['b', 'nuke']);
    expect(names(run([{ type: 'move-team', id: 'b', by: 1 }], two))).toEqual(['nuke', 'b']);
  });

  it('opens an app where it was closed', () => {
    const desk = { w: 1400, h: 800 };
    const size = { w: 900, h: 600 };
    const s = run([
      { type: 'windows', change: (w) => open(w, '/gear', size, desk) },
      { type: 'windows', change: (w) => moveTo(w, 'gear', { x: 40, y: 50, w: 500, h: 400 }, desk) },
      { type: 'windows', change: (w) => close(w, 'gear') },
    ]);
    const { spots } = s.save.desk;
    expect(spots?.gear).toEqual({ x: 40, y: 50, w: 500, h: 400, place: 'free' });
    expect(open([], '/gear', size, desk, spots?.gear)[0]).toMatchObject({ key: 'gear', x: 40, y: 50, w: 500, h: 400 });
  });
});

describe('onlyWindowsMoved', () => {
  const start = initialState(nuke);
  it('tells a moved window from anything an app shows', () => {
    const moved = run([{ type: 'windows', change: (w) => [...w] }], start);
    expect(moved).not.toBe(start);
    expect(onlyWindowsMoved(start, moved)).toBe(true);
    for (const action of [
      { type: 'say', text: 'Hi' },
      { type: 'desk', part: { volume: 10 } },
      { type: 'favourite', slug: 'tyr' },
      { type: 'pick-up', unitId: TYR },
      { type: 'hold', unitId: TYR },
    ] as const satisfies readonly Action[])
      expect(onlyWindowsMoved(start, run([action], start))).toBe(false);
  });
});

describe('older saves', () => {
  it('get the desktop, the Valze teams, and lose nothing', () => {
    const { version: _, ...rest } = nuke;
    const { theme, owned, notes, gear, teams, currentId } = rest;
    const old = {
      version: 2,
      theme: null,
      owned: { ...owned, [TYR]: 1 },
      notes: { ...notes, [TYR]: 'hi' },
      gear,
      teams,
      currentId,
    };
    expect(theme).toBe('dark');
    const next = anySaveSchema.parse(old);
    expect(next).toMatchObject({
      version: 3,
      theme: 'dark',
      owned: { [TYR]: 1 },
      notes: { [TYR]: 'hi' },
      currentId: 'valze-santa',
    });
    expect(next.teams.map((t) => t.name)).toEqual([
      'Physical nuke',
      'Valze, Dominant Santa',
      'Valze, Night of Betrayal',
    ]);
    const all = next.teams.flatMap((t) => t.slots.map((s) => s.unitId));
    expect(all.filter((id) => !units.has(id))).toEqual([]);
  });
});

describe('arrange', () => {
  it('stands every meta team on tiles of its own, the main attacker in the middle', () => {
    for (const { members } of lineups) {
      const ids = members.map((m) => m.unitId);
      const slots = arrange(ids, units);
      expect(slots.map((s) => s.unitId)).toEqual(ids);
      expect(new Set(slots.map((s) => `${s.row},${s.col}`)).size).toBe(5);
    }
    const santa = lineups.find((l) => l.name.startsWith('Dominant Santa Valze'));
    const slots = arrange(santa?.members.map((m) => m.unitId) ?? [], units);
    expect(slots.at(-1)).toMatchObject({ row: 1, col: 1 });
  });
});
