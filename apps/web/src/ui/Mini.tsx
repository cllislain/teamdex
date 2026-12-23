import { spOf, type Unit } from '../units.ts';
import { Portrait } from './Picture.tsx';

/** A costume as a small flat cartridge. */
export function Mini({ unit, isOpen, onClick }: { unit: Unit; isOpen: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      className={isOpen ? 'mini is-open' : 'mini'}
      data-costume={unit.id}
      data-element={unit.attributes?.element}
      title={unit.name}
      onClick={onClick}
    >
      <span className="art" data-element={unit.attributes?.element}>
        <Portrait unit={unit} lazy />
        {unit.mine && <b className="level">+{unit.level}</b>}
      </span>
      <span className="mini-label">
        <strong>{unit.costume}</strong>
        <small>
          {unit.character}, {spOf(unit) ?? '?'} SP
        </small>
      </span>
    </button>
  );
}
