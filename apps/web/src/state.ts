import type { GamePack } from '@teamdex/core';
import { newTeam, type Save, type SavedTeam } from './save.ts';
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
  readonly selected: string | null;
  /** The unit picked up by tap or keyboard, waiting for a tile. */
  readonly carry: string | null;
  /** The buff whose givers are lifted. */
  readonly raised: string | null;
  readonly note: Note | null;
}

export type Action =
  | { readonly type: 'place'; readonly unitId: string; readonly tile: Tile }
  | { readonly type: 'take-off' | 'hold' | 'select' | 'pick-up' | 'own'; readonly unitId: string }
  | { readonly type: 'reorder'; readonly unitId: string; readonly by: -1 | 1 }
  | { readonly type: 'raise'; readonly buffId: string }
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

export function initialState(save: Save): State {
  const selected = currentTeam(save).slots.at(-1)?.unitId ?? null;
  return { save, past: [], selected, carry: null, raised: null, note: null };
}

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
        if (result.ok) return { ...changeTeam(state, result.team), selected: action.unitId, carry: null };
        const costume = units.get(action.unitId)?.costume ?? '';
        const fix = result.swap && { label: `Swap to ${costume}`, unitId: action.unitId, tile: result.swap };
        return { ...state, carry: null, note: { text: result.why, ...(fix && { fix }) } };
      }
      case 'take-off':
        return changeTeam(state, takeOff(team, action.unitId));
      case 'hold':
        return { ...changeTeam(state, toggleHold(team, action.unitId)), selected: action.unitId };
      case 'reorder':
        return changeTeam(state, reorder(team, action.unitId, action.by));
      case 'select':
        return { ...state, selected: action.unitId, note: null };
      case 'pick-up': {
        const carry = state.carry === action.unitId ? null : action.unitId;
        return { ...state, selected: action.unitId, carry, note: null };
      }
      case 'raise':
        return { ...state, raised: state.raised === action.buffId ? null : action.buffId };
      case 'own': {
        const { owned } = state.save;
        const next = owned.includes(action.unitId)
          ? owned.filter((id) => id !== action.unitId)
          : [...owned, action.unitId];
        return { ...state, save: { ...state.save, owned: next } };
      }
      case 'new-team': {
        const teams = [...state.save.teams, newTeam(action.id, freeName(state.save.teams))];
        return { ...change(state, { teams, currentId: action.id }), selected: null };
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
        return { ...next, selected: null, note: { text: `${team.name} is deleted. Undo brings it back.` } };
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
