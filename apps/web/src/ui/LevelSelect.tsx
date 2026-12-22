import { LEVELS } from '@teamdex/game-brown-dust-2';
import type { Dispatch } from 'react';
import type { Save } from '../save.ts';
import type { Action } from '../state.ts';
import type { Unit } from '../units.ts';

interface Props {
  readonly unit: Unit;
  readonly owned: Save['owned'];
  readonly dispatch: Dispatch<Action>;
}

/** Whether the owner has a costume, and at which level. */
export function LevelSelect({ unit, owned, dispatch }: Props) {
  return (
    <select
      aria-label={`${unit.name}: my level`}
      className={unit.id in owned ? 'has' : undefined}
      value={owned[unit.id] ?? ''}
      onChange={(e) => {
        dispatch({ type: 'own', unitId: unit.id, level: e.target.value === '' ? null : Number(e.target.value) });
      }}
    >
      <option value="">Not owned</option>
      {LEVELS.slice(0, 6).map((name, level) => (
        <option key={name} value={level}>
          Owned {name}
        </option>
      ))}
    </select>
  );
}
