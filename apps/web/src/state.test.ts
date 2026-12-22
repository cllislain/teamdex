import { brownDust2 } from '@teamdex/game-brown-dust-2';
import { describe, expect, it } from 'vitest';
import { emptySave, saveSchema, type Save } from './save.ts';
import { createReducer, currentTeam, initialState, type Action, type State } from './state.ts';
import { turnOne } from './team-rules.ts';
import { buildUnits } from './units.ts';

const units = new Map(buildUnits([]).map((u) => [u.id, u]));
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
  const check = (s: State) => turnOne(brownDust2, units, team(s));

  it('finds a shortage and who to hold back', () => {
    expect(check(run([]))).toMatchObject({ spent: 18, start: 15, short: 3, holdBack: { id: TYR } });
    expect(check(run([{ type: 'hold', unitId: TYR }]))).toMatchObject({ spent: 13, short: 0, holdBack: null });
  });

  it('names the units whose cost is not known instead of counting them as free', () => {
    const s = run([{ type: 'take-off', unitId: ROU }, placeAt(CAT, 2, 2)]);
    expect(check(s).unknown.map((u) => u.id)).toEqual([CAT]);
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

describe('picking up, owning and theme', () => {
  it('puts a unit back down when it is picked up twice', () => {
    expect(run([{ type: 'pick-up', unitId: TYR }]).carry).toBe(TYR);
    expect(
      run([
        { type: 'pick-up', unitId: TYR },
        { type: 'pick-up', unitId: TYR },
      ]).carry,
    ).toBeNull();
  });

  it('marks a unit as owned and back, and remembers the theme', () => {
    expect(run([{ type: 'own', unitId: CAT }]).save.owned).toEqual([CAT]);
    expect(
      run([
        { type: 'own', unitId: CAT },
        { type: 'own', unitId: CAT },
      ]).save.owned,
    ).toEqual([]);
    expect(run([{ type: 'theme', theme: 'dark' }]).save.theme).toBe('dark');
  });
});
