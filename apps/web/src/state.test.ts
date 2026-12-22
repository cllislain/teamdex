import { brownDust2 } from '@teamdex/game-brown-dust-2';
import { describe, expect, it } from 'vitest';
import { emptySave, saveSchema, type GearPiece, type Save } from './save.ts';
import { createReducer, currentTeam, initialState, type Action, type State } from './state.ts';
import { turnOne } from './team-rules.ts';
import { buildUnits, spOf } from './units.ts';

const units = new Map(buildUnits({ portrait: [], outfit: [], gear: [], element: [] }).map((u) => [u.id, u]));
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
  const at = (owned: Save['owned']) => (s: State) =>
    turnOne(brownDust2, units, team(s), (id) => {
      const unit = units.get(id);
      return unit ? spOf(unit, owned) : null;
    });
  const mine = { [LIBERTA]: 1, [ROU]: 1, [TERESSE]: 1, [BLADE]: 0, [TYR]: 1 };

  it('finds a shortage and who to hold back', () => {
    expect(at(mine)(run([]))).toMatchObject({ spent: 19, start: 15, short: 4, holdBack: { id: TYR } });
    expect(at(mine)(run([{ type: 'hold', unitId: TYR }]))).toMatchObject({ spent: 14, short: 0, holdBack: null });
  });

  it('counts the cost at the level the owner has', () => {
    expect(at({})(run([])).spent).toBe(3 + 4 + 4 + 5 + 6);
  });

  it('names the units whose cost is not known instead of counting them as free', () => {
    const santa = 'valze-dominant-santa';
    const s = run([{ type: 'take-off', unitId: ROU }, placeAt(santa, 2, 2)]);
    expect(at(mine)(s).unknown.map((u) => u.id)).toEqual([santa]);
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

describe('picking up, owning, notes, gear and theme', () => {
  it('puts a unit back down when it is picked up twice', () => {
    expect(run([{ type: 'pick-up', unitId: TYR }]).carry).toBe(TYR);
    expect(
      run([
        { type: 'pick-up', unitId: TYR },
        { type: 'pick-up', unitId: TYR },
      ]).carry,
    ).toBeNull();
  });

  it('remembers a level, and forgets the costume again', () => {
    expect(run([{ type: 'own', unitId: CAT, level: 5 }]).save.owned).toEqual({ [CAT]: 5 });
    const gone = run([
      { type: 'own', unitId: CAT, level: 5 },
      { type: 'own', unitId: CAT, level: null },
    ]);
    expect(gone.save.owned).toEqual({});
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

  it('remembers the theme', () => {
    expect(run([{ type: 'theme', theme: 'dark' }]).save.theme).toBe('dark');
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
