import { useState, type Dispatch } from 'react';
import type { Board } from '../board/board.ts';
import type { SavedTeam } from '../save.ts';
import type { Action } from '../state.ts';
import { search, type AppUnit } from '../units.ts';
import { Portrait } from './Portrait.tsx';

const LIMIT = 40;

interface Props {
  readonly board: Board | null;
  readonly units: readonly AppUnit[];
  readonly owned: readonly string[];
  readonly team: SavedTeam;
  readonly carry: string | null;
  readonly dispatch: Dispatch<Action>;
}

/** The unit list. A search always looks through everyone. */
export function Tray({ board, units, owned, team, carry, dispatch }: Props) {
  const [query, setQuery] = useState('');
  const [mine, setMine] = useState(owned.length > 0);
  const placed = new Set(team.slots.map((s) => s.unitId));
  const pool = query.trim() === '' && mine ? units.filter((u) => owned.includes(u.id)) : search(units, query);
  const found = pool.toSorted((a, b) => Number(placed.has(a.id)) - Number(placed.has(b.id)));
  const rest = found.length - LIMIT;

  return (
    <section className="tray" aria-label="Units">
      <div className="bar">
        <h2>Units</h2>
        <input
          type="search"
          placeholder="Find a character or costume"
          aria-label="Find a character or costume"
          autoComplete="off"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
          }}
        />
        <div className="seg" role="group" aria-label="Which units">
          <button
            type="button"
            aria-pressed={mine}
            onClick={() => {
              setMine(true);
            }}
          >
            Mine {owned.length}
          </button>
          <button
            type="button"
            aria-pressed={!mine}
            onClick={() => {
              setMine(false);
            }}
          >
            All {units.length}
          </button>
        </div>
      </div>
      <ul className="units" key={`${query}/${String(mine)}`}>
        {found.slice(0, LIMIT).map((unit) => (
          <li key={unit.id}>
            <button
              type="button"
              className="unit"
              data-id={unit.id}
              aria-pressed={carry === unit.id}
              aria-label={`${unit.name}${placed.has(unit.id) ? ', on the mat' : ''}`}
              onPointerDown={(e) => {
                board?.pressList(unit.id, e);
              }}
              onClick={() => {
                if (board?.justDragged) return;
                dispatch({ type: placed.has(unit.id) ? 'select' : 'pick-up', unitId: unit.id });
              }}
            >
              <Portrait unit={unit} />
              <span>{unit.character}</span>
              <small>{placed.has(unit.id) ? 'On the mat' : unit.costume}</small>
            </button>
          </li>
        ))}
        {rest > 0 && <li className="more">{rest} more. Search to narrow it down.</li>}
        {found.length === 0 && (
          <li className="more">
            {query.trim() === '' ? 'None yet. Open All, pick a unit, then "Add to mine".' : 'No unit by that name.'}
          </li>
        )}
      </ul>
    </section>
  );
}
