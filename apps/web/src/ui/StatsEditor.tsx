import { useTeamdex } from '../context.ts';
import { statsOf } from '../fighters.ts';
import type { Unit } from '../units.ts';
import { NumberField } from './NumberField.tsx';

/** A character's own numbers, straight from the status screen in the game. */
export function StatsEditor({ unit }: { unit: Unit }) {
  const { save, dispatch } = useTeamdex();
  const stats = statsOf(save, unit);
  const set = (part: Partial<typeof stats>) => {
    dispatch({ type: 'set', part: { stats: { ...save.stats, [unit.slug]: { ...stats, ...part } } } });
  };
  const magic = unit.attributes?.damage === 'magic';
  return (
    <div className="numbers">
      <NumberField
        label={magic ? 'M.ATK' : 'ATK'}
        value={stats.attack}
        max={100000}
        onChange={(attack) => {
          set({ attack });
        }}
      />
      <NumberField
        label="Crit rate"
        unit="%"
        value={stats.critRate}
        max={500}
        onChange={(critRate) => {
          set({ critRate });
        }}
      />
      <NumberField
        label="Crit damage"
        unit="%"
        value={stats.critDamage}
        max={3000}
        onChange={(critDamage) => {
          set({ critDamage });
        }}
      />
      <NumberField
        label="Property"
        unit="%"
        value={stats.property}
        max={1000}
        onChange={(property) => {
          set({ property });
        }}
      />
      <NumberField
        label="HP"
        value={stats.hp}
        max={500000}
        onChange={(hp) => {
          set({ hp });
        }}
      />
      {save.stats[unit.slug] === undefined ? (
        <p className="muted">Example numbers. Type {unit.character}&apos;s own from the game.</p>
      ) : (
        <button
          type="button"
          className="link"
          onClick={() => {
            const { [unit.slug]: _, ...rest } = save.stats;
            dispatch({ type: 'set', part: { stats: rest } });
          }}
        >
          Back to example numbers
        </button>
      )}
    </div>
  );
}
