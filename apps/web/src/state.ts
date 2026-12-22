import { findMode, type GamePack } from '@teamdex/core';
import { GEAR_SLOTS } from '@teamdex/game-brown-dust-2';
import { newTeam, type GearPiece, type Save, type SavedTeam } from './save.ts';
import { place, reorder, takeOff, toggleHold, type Tile, type Units } from './team-rules.ts';

export interface Note {
  readonly text: string;
  /** Offers to put the unit on this tile instead. */
  readonly fix?: { readonly label: string; readonly unitId: string; readonly tile: Tile };
}

export interface State {
  readonly save: Save;
  /** Older versions of the teams, newest last. */
  readonly past: readonly Pick<Save, 'teams' | 'currentId'>[];
  /** The unit picked up by tap or keyboard, waiting for a tile. */
  readonly carry: string | null;
  readonly note: Note | null;
}

export type Action =
  | { readonly type: 'place'; readonly unitId: string; readonly tile: Tile }
  | { readonly type: 'take-off' | 'hold' | 'pick-up' | 'carry'; readonly unitId: string }
  /** null: the owner does not have it. */
  | { readonly type: 'own'; readonly unitId: string; readonly level: number | null }
  | { readonly type: 'note'; readonly unitId: string; readonly text: string }
  | { readonly type: 'gear'; readonly slug: string; readonly slot: number; readonly piece: GearPiece | null }
  | { readonly type: 'mode'; readonly modeId: string }
  | { readonly type: 'reorder'; readonly unitId: string; readonly by: -1 | 1 }
  | { readonly type: 'new-team'; readonly id: string }
  | { readonly type: 'rename-team'; readonly name: string }
  | { readonly type: 'switch-team'; readonly id: string }
  | { readonly type: 'theme'; readonly theme: 'light' | 'dark' }
  | { readonly type: 'delete-team' | 'undo' | 'dismiss' };

const UNDO_STEPS = 30;

export function currentTeam(save: Save): SavedTeam {
  const team = save.teams.find((t) => t.id === save.currentId) ?? save.teams[0];
  if (!team) throw new Error('A save always holds at least one team.');
  return team;
}

export const initialState = (save: Save): State => ({ save, past: [], carry: null, note: null });

/** A change to the teams that Undo can take back. */
function change(state: State, next: Partial<Pick<Save, 'teams' | 'currentId'>>): State {
  const { teams, currentId } = state.save;
  return {
    ...state,
    save: { ...state.save, ...next },
    past: [...state.past, { teams, currentId }].slice(-UNDO_STEPS),
    note: null,
    carry: null,
  };
}

function changeTeam(state: State, next: SavedTeam): State {
  if (next === currentTeam(state.save)) return state;
  return change(state, { teams: state.save.teams.map((t) => (t.id === next.id ? next : t)) });
}

/** "New team", "New team 2" and so on. */
function freeName(teams: readonly SavedTeam[]): string {
  const taken = new Set(teams.map((t) => t.name));
  let name = 'New team';
  for (let n = 2; taken.has(name); n++) name = `New team ${n}`;
  return name;
}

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
      case 'own': {
        const { [action.unitId]: _, ...rest } = state.save.owned;
        const owned = action.level === null ? rest : { ...rest, [action.unitId]: action.level };
        return { ...state, save: { ...state.save, owned } };
      }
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
        const teams = [...state.save.teams, newTeam(action.id, freeName(state.save.teams))];
        return change(state, { teams, currentId: action.id });
      }
      case 'rename-team': {
        const name = action.name.trim().slice(0, 60);
        return name === '' || name === team.name ? state : changeTeam(state, { ...team, name });
      }
      case 'switch-team': {
        if (!state.save.teams.some((t) => t.id === action.id)) return state;
        return { ...initialState({ ...state.save, currentId: action.id }), past: state.past };
      }
      case 'delete-team': {
        const left = state.save.teams.filter((t) => t.id !== team.id);
        // The last team is emptied instead, so there is always one to work on.
        const teams = left.length > 0 ? left : [newTeam(team.id, 'My team')];
        const next = change(state, { teams, currentId: teams.at(-1)?.id ?? team.id });
        return { ...next, note: { text: `${team.name} is deleted. Undo brings it back.` } };
      }
      case 'theme':
        return { ...state, save: { ...state.save, theme: action.theme } };
      case 'undo': {
        const last = state.past.at(-1);
        if (!last) return state;
        return { ...state, save: { ...state.save, ...last }, past: state.past.slice(0, -1), note: null, carry: null };
      }
      case 'dismiss':
        return { ...state, note: null, carry: null };
    }
  };
