import { LEVELS } from '@teamdex/game-brown-dust-2';
import { useTeamdex } from '../context.ts';
import type { Unit } from '../units.ts';

/** Whether the owner has a costume, and at which level. */
export function LevelSelect({ unit }: { unit: Unit }) {
  const { save, dispatch } = useTeamdex();
  const { owned } = save;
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
