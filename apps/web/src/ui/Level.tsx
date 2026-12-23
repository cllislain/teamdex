import { useTeamdex } from '../context.ts';
import type { Unit } from '../units.ts';

const LEVELS = [0, 1, 2, 3, 4, 5] as const;

/** A costume's level, or that he does not have it. */
export function Level({
  unit,
  level,
  onPick,
}: {
  unit: Unit;
  level: number | null;
  onPick: (level: number | null) => void;
}) {
  return (
    <select
      className={level === null ? undefined : 'has'}
      aria-label={`Level of ${unit.name}`}
      value={level ?? ''}
      onChange={(e) => {
        onPick(e.target.value === '' ? null : Number(e.target.value));
      }}
    >
      <option value="">Not mine</option>
      {LEVELS.map((n) => (
        <option key={n} value={n}>
          +{n}
        </option>
      ))}
    </select>
  );
}

/** The owner's level of a costume, saved as soon as he picks it. */
export function MyLevel({ unit }: { unit: Unit }) {
  const { owned } = useTeamdex().save;
  const { dispatch } = useTeamdex();
  return (
    <Level
      unit={unit}
      level={owned[unit.id] ?? null}
      onPick={(level) => {
        const { [unit.id]: _, ...rest } = owned;
        dispatch({ type: 'set', part: { owned: level === null ? rest : { ...rest, [unit.id]: level } } });
      }}
    />
  );
}

/** Whether the skill potentials of a costume are open. Only matters for one he has. */
export function MyPotentials({ unit, short = false }: { unit: Unit; short?: boolean }) {
  const { save, dispatch } = useTeamdex();
  const { potentials } = save;
  const isOpen = potentials.includes(unit.id);
  return (
    <label className="check">
      <input
        type="checkbox"
        aria-label={short ? `Skill potentials of ${unit.name} open` : undefined}
        checked={isOpen}
        onChange={() => {
          const next = isOpen ? potentials.filter((id) => id !== unit.id) : [...potentials, unit.id];
          dispatch({ type: 'set', part: { potentials: next } });
        }}
      />
      {short ? <span title="Skill potentials open">Pot.</span> : 'Skill potentials open'}
    </label>
  );
}

/** Says who in a team counts at +5 because the owner has not listed them, and lets him choose. */
export function LevelsNote({ units }: { units: readonly Unit[] }) {
  const { save, dispatch, open } = useTeamdex();
  const isFull = save.desk.levels === 'full';
  const others = units.filter((u) => !u.mine);
  return (
    <div className="levels-note">
      <span className="choice" role="group" aria-label="Count with">
        {(
          [
            ['mine', 'My levels'],
            ['full', 'Everyone +5'],
          ] as const
        ).map(([value, name]) => (
          <button
            key={value}
            type="button"
            aria-pressed={(value === 'full') === isFull}
            onClick={() => {
              dispatch({ type: 'desk', part: { levels: value } });
            }}
          >
            {name}
          </button>
        ))}
      </span>
      {!isFull && others.length > 0 && (
        <span className="muted">
          Not on your list, so at +5: {others.map((u) => u.character).join(', ')}.{' '}
          <button
            type="button"
            className="link"
            onClick={() => {
              open('/mine?page=list&show=all');
            }}
          >
            Set them
          </button>
        </span>
      )}
    </div>
  );
}

/** Says who still counts with example stats, and where to put in the real ones. */
export function StatsNote({ units }: { units: readonly Unit[] }) {
  const { save, open } = useTeamdex();
  const names = [...new Set(units.filter((u) => !save.stats[u.slug]).map((u) => u.character))];
  if (names.length === 0) return null;
  return (
    <p className="muted">
      Example stats, not yours: {names.slice(0, 6).join(', ')}
      {names.length > 6 && ` and ${names.length - 6} more`}.{' '}
      <button
        type="button"
        className="link"
        onClick={() => {
          open('/mine?page=stats');
        }}
      >
        Read them from screenshots
      </button>
    </p>
  );
}
