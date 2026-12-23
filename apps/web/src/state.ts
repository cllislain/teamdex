import { findMode, type GamePack } from '@teamdex/core';
import { GEAR_SLOTS } from '@teamdex/game-brown-dust-2';
import type { Windows } from './desk/windows.ts';
import { newTeam, type Desk, type GearPiece, type Save, type SavedTeam, type Slot } from './save.ts';
import { place, reorder, takeOff, toggleHold, type Tile, type Units } from './team-rules.ts';

export interface Note {
  readonly text: string;
  /** Offers to put the unit on this tile instead. */
  readonly fix?: { readonly label: string; readonly unitId: string; readonly tile: Tile };
  /** Offers to take the last change back. */
  readonly undo?: true;
}

export interface State {
  readonly save: Save;
  /** Older versions of the teams, newest last. */
  readonly past: readonly Pick<Save, 'teams' | 'currentId' | 'bin'>[];
  /** The unit picked up by tap or keyboard, waiting for a tile. */
  readonly carry: string | null;
  readonly note: Note | null;
}

export type Action =
  | { readonly type: 'place'; readonly unitId: string; readonly tile: Tile }
  | { readonly type: 'take-off' | 'hold' | 'pick-up' | 'carry'; readonly unitId: string }
  | { readonly type: 'note'; readonly unitId: string; readonly text: string }
  | { readonly type: 'gear'; readonly slug: string; readonly slot: number; readonly piece: GearPiece | null }
  | { readonly type: 'mode'; readonly modeId: string }
  | { readonly type: 'reorder'; readonly unitId: string; readonly by: -1 | 1 }
  /** Without slots, an empty team. */
  | { readonly type: 'new-team'; readonly id: string; readonly name?: string; readonly slots?: readonly Slot[] }
  | { readonly type: 'copy-team'; readonly id: string }
  | { readonly type: 'place-team'; readonly place: string }
  | { readonly type: 'rename-team'; readonly name: string }
  | { readonly type: 'switch-team'; readonly id: string }
  | { readonly type: 'restore-team'; readonly id: string }
  | {
      readonly type: 'plan';
      readonly unitId: string;
      readonly turn: number;
      readonly choice: 'skill' | 'basic' | 'skip';
    }
  | { readonly type: 'favourite'; readonly slug: string }
  /** Replaces whole parts of the save that only one app writes. */
  | { readonly type: 'set'; readonly part: Partial<Pick<Save, OwnPart>> }
  | { readonly type: 'desk'; readonly part: Partial<Desk> }
  | { readonly type: 'windows'; readonly change: (windows: Windows) => Windows }
  /** A whole other save, from a backup. */
  | { readonly type: 'load'; readonly save: Save }
  | { readonly type: 'say'; readonly text: string }
  /** Without an id, the open team. */
  | { readonly type: 'delete-team'; readonly id?: string }
  | { readonly type: 'undo' | 'dismiss' };

type OwnPart =
  | 'owned'
  | 'potentials'
  | 'theme'
  | 'stats'
  | 'fight'
  | 'tiers'
  | 'tasks'
  | 'codes'
  | 'files'
  | 'pulls'
  | 'best'
  | 'bin';

const alike = (a: object, b: object, apart: string): boolean =>
  Object.keys({ ...a, ...b }).every((k) => k === apart || a[k as keyof typeof a] === b[k as keyof typeof b]);
/** True when nothing changed but where the windows are. No app shows that, so none has to draw again. */
export const onlyWindowsMoved = (a: State, b: State): boolean =>
  alike(a, b, 'save') && alike(a.save, b.save, 'desk') && alike(a.save.desk, b.save.desk, 'windows');

const UNDO_STEPS = 30;

export function currentTeam(save: Save): SavedTeam {
  const team = save.teams.find((t) => t.id === save.currentId) ?? save.teams[0];
  if (!team) throw new Error('A save always holds at least one team.');
  return team;
}

export const initialState = (save: Save): State => ({ save, past: [], carry: null, note: null });

/** A change to the teams that Undo can take back. */
function change(state: State, next: Partial<Pick<Save, 'teams' | 'currentId' | 'bin'>>): State {
  const { teams, currentId, bin } = state.save;
  return {
    ...state,
    save: { ...state.save, ...next },
    past: [...state.past, { teams, currentId, bin }].slice(-UNDO_STEPS),
    note: null,
    carry: null,
  };
}

function changeTeam(state: State, next: SavedTeam): State {
  if (next === currentTeam(state.save)) return state;
  return change(state, { teams: state.save.teams.map((t) => (t.id === next.id ? next : t)) });
}

/** "New team", "New team 2" and so on. */
function freeName(teams: readonly SavedTeam[], wanted = 'New team'): string {
  const taken = new Set(teams.map((t) => t.name));
  const base = wanted.trim().slice(0, 56) || 'New team';
  let name = base;
  for (let n = 2; taken.has(name); n++) name = `${base} ${n}`;
  return name;
}

const toggle = (list: readonly string[], item: string): string[] =>
  list.includes(item) ? list.filter((x) => x !== item) : [...list, item];

export const createReducer =
  (pack: GamePack, units: Units) =>
  (state: State, action: Action): State => {
    const team = currentTeam(state.save);
    switch (action.type) {
      case 'place': {
        const result = place(pack, units, team, action.unitId, action.tile);
        if (result.ok) return { ...changeTeam(state, result.team), carry: null };
        const costume = units.get(action.unitId)?.costume ?? '';
        const fix = result.swap && { label: `Swap to ${costume}`, unitId: action.unitId, tile: result.swap };
        return { ...state, carry: null, note: { text: result.why, ...(fix && { fix }) } };
      }
      case 'take-off':
        return changeTeam(state, takeOff(team, action.unitId));
      case 'hold':
        return changeTeam(state, toggleHold(team, action.unitId));
      case 'reorder':
        return changeTeam(state, reorder(team, action.unitId, action.by));
      case 'pick-up':
        return { ...state, carry: state.carry === action.unitId ? null : action.unitId, note: null };
      case 'carry':
        return { ...state, carry: action.unitId, note: null };
      case 'note': {
        const { [action.unitId]: _, ...rest } = state.save.notes;
        const text = action.text.slice(0, 4000);
        const notes = text.trim() === '' ? rest : { ...rest, [action.unitId]: text };
        return { ...state, save: { ...state.save, notes } };
      }
      case 'gear': {
        const { [action.slug]: before, ...rest } = state.save.gear;
        const pieces = GEAR_SLOTS.map((_, i) => (i === action.slot ? action.piece : (before?.[i] ?? null)));
        const gear = pieces.some((p) => p !== null) ? { ...rest, [action.slug]: pieces } : rest;
        return { ...state, save: { ...state.save, gear } };
      }
      case 'mode': {
        const field = findMode(pack, action.modeId)?.battlefield;
        if (!field || action.modeId === team.modeId) return state;
        // Whoever stands outside the new battlefield leaves the team; Undo brings them back.
        const slots = team.slots.filter((s) => s.row < field.rows && s.col < field.cols);
        const held = team.held.filter((id) => slots.some((s) => s.unitId === id));
        return changeTeam(state, { ...team, modeId: action.modeId, slots, held });
      }
      case 'new-team': {
        const next = newTeam(action.id, freeName(state.save.teams, action.name));
        const teams = [...state.save.teams, { ...next, slots: [...(action.slots ?? [])] }];
        return change(state, { teams, currentId: action.id });
      }
      case 'copy-team': {
        const copy = { ...team, id: action.id, name: freeName(state.save.teams, team.name) };
        return change(state, { teams: [...state.save.teams, copy], currentId: action.id });
      }
      case 'place-team':
        return changeTeam(state, { ...team, place: action.place });
      case 'rename-team': {
        const name = action.name.trim().slice(0, 60);
        return name === '' || name === team.name ? state : changeTeam(state, { ...team, name });
      }
      case 'switch-team': {
        if (!state.save.teams.some((t) => t.id === action.id)) return state;
        return { ...initialState({ ...state.save, currentId: action.id }), past: state.past };
      }
      case 'delete-team': {
        const gone = state.save.teams.find((t) => t.id === (action.id ?? team.id));
        if (!gone) return state;
        const left = state.save.teams.filter((t) => t !== gone);
        // The last team is emptied instead, so there is always one to work on.
        const teams = left.length > 0 ? left : [newTeam(gone.id, 'My team')];
        // An empty team leaves nothing to bring back.
        const bin = gone.slots.length > 0 ? [gone, ...state.save.bin.filter((t) => t.id !== gone.id)] : state.save.bin;
        const currentId = gone === team ? (teams.at(-1)?.id ?? team.id) : team.id;
        const next = change(state, { teams, currentId, bin: bin.slice(0, 50) });
        return { ...next, note: { text: `${gone.name} is in the bin.`, undo: true } };
      }
      case 'restore-team': {
        const back = state.save.bin.find((t) => t.id === action.id);
        if (!back) return state;
        // The last team keeps its id when it is emptied, so the one coming back may need a new one.
        const taken = state.save.teams.some((t) => t.id === back.id);
        const id = taken ? `${back.id.slice(0, 50)}-back` : back.id;
        const others = state.save.teams.filter((t) => t.id !== id);
        const next = { ...back, id, name: freeName(others, back.name) };
        const bin = state.save.bin.filter((t) => t !== back);
        return change(state, { teams: [...others, next], currentId: id, bin });
      }
      case 'plan': {
        const key = `${action.turn} ${action.unitId}`;
        const { [key]: _, ...rest } = state.save.plans[team.id] ?? {};
        const plan = action.choice === 'skill' ? rest : { ...rest, [key]: action.choice };
        const { [team.id]: __, ...others } = state.save.plans;
        const plans = Object.keys(plan).length > 0 ? { ...others, [team.id]: plan } : others;
        return { ...state, save: { ...state.save, plans } };
      }
      case 'favourite':
        return { ...state, save: { ...state.save, favourites: toggle(state.save.favourites, action.slug) } };
      case 'set':
        return { ...state, save: { ...state.save, ...action.part } };
      case 'desk':
        return { ...state, save: { ...state.save, desk: { ...state.save.desk, ...action.part } } };
      case 'windows': {
        const windows = action.change(state.save.desk.windows);
        if (windows === state.save.desk.windows) return state;
        return { ...state, save: { ...state.save, desk: { ...state.save.desk, windows: [...windows] } } };
      }
      case 'load':
        return { ...initialState(action.save), note: { text: 'The backup is loaded.' } };
      case 'say':
        return { ...state, note: { text: action.text } };
      case 'undo': {
        const last = state.past.at(-1);
        if (!last) return state;
        return { ...state, save: { ...state.save, ...last }, past: state.past.slice(0, -1), note: null, carry: null };
      }
      case 'dismiss':
        return { ...state, note: null, carry: null };
    }
  };
