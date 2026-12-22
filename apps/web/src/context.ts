import { createContext, use, type Dispatch } from 'react';
import type { Save } from './save.ts';
import type { SaveStatus } from './saver.ts';
import type { Action, State } from './state.ts';
import type { Character, Unit } from './units.ts';

export interface Teamdex {
  readonly state: State;
  readonly save: Save;
  readonly dispatch: Dispatch<Action>;
  readonly units: readonly Unit[];
  readonly byId: ReadonlyMap<string, Unit>;
  readonly characters: readonly Character[];
  readonly status: SaveStatus;
  /** Opens an address in its window. */
  readonly open: (to: string) => void;
}

export const TeamdexContext = createContext<Teamdex | null>(null);

export function useTeamdex(): Teamdex {
  const value = use(TeamdexContext);
  if (!value) throw new Error('This belongs inside the desktop.');
  return value;
}
