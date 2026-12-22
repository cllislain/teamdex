import type { Dispatch } from 'react';
import { Link, setQuery, useAddress } from '../router.tsx';
import type { Save } from '../save.ts';
import type { Action } from '../state.ts';
import { AttributeFilters, Choice, ClearFilters, passes, SearchBox } from '../ui/Filters.tsx';
import { LevelSelect } from '../ui/LevelSelect.tsx';
import { ElementIcon, Portrait } from '../ui/Picture.tsx';
import { matches, spOf, type Unit } from '../units.ts';

interface Props {
  readonly units: readonly Unit[];
  readonly owned: Save['owned'];
  readonly dispatch: Dispatch<Action>;
}

const SORTS = { character: 'Character', name: 'Costume name', sp: 'Lowest SP first' } as const;

function sorted(units: readonly Unit[], by: string | null, owned: Save['owned']): readonly Unit[] {
  if (by === 'name') return units.toSorted((a, b) => a.costume.localeCompare(b.costume));
  if (by === 'sp') return units.toSorted((a, b) => (spOf(a, owned) ?? 99) - (spOf(b, owned) ?? 99));
  return units;
}

export function Costumes({ units, owned, dispatch }: Props) {
  const { query } = useAddress();
  const have = query.get('have');
  const sp = query.get('sp');
  const by = query.get('sort');
  const found = units.filter(
    (u) =>
      passes(query, u) &&
      (have === null || u.id in owned === (have === 'yes')) &&
      (sp === null || String(spOf(u, owned)) === sp) &&
      matches(query.get('q') ?? '', `${u.character} ${u.costume}`),
  );
  return (
    <main>
      <h1>Costumes</h1>
      <div className="filters">
        <SearchBox query={query} label="Costume or character" />
        <AttributeFilters query={query} />
        <Choice
          name="have"
          label="Owned"
          query={query}
          options={[
            ['yes', 'Owned'],
            ['no', 'Not owned'],
          ]}
        />
        <label>
          SP{' '}
          <select
            value={sp ?? ''}
            onChange={(e) => {
              setQuery({ sp: e.target.value });
            }}
          >
            <option value="">Any</option>
            {['1', '2', '3', '4', '5', '6', '7'].map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        </label>
        <label>
          Sort{' '}
          <select
            value={by ?? 'character'}
            onChange={(e) => {
              setQuery({ sort: e.target.value === 'character' ? null : e.target.value });
            }}
          >
            {Object.entries(SORTS).map(([value, name]) => (
              <option key={value} value={value}>
                {name}
              </option>
            ))}
          </select>
        </label>
      </div>
      <p className="count">
        {found.length} {found.length === 1 ? 'costume' : 'costumes'}. You own {Object.keys(owned).length} of{' '}
        {units.length}. <ClearFilters query={query} />
      </p>
      <ul className="grid">
        {sorted(found, by, owned).map((u) => {
          const cost = spOf(u, owned);
          return (
            <li key={u.id}>
              <Link to={`/characters/${u.slug}?costume=${u.id}`} className="tile">
                <span className="art">
                  <Portrait unit={u} lazy />
                  {u.attributes && <ElementIcon element={u.attributes.element} />}
                </span>
                <span className="tile-name">{u.costume}</span>
                <span className="tile-info">
                  <span>{u.character}</span>
                  {cost !== null && <span>{cost} SP</span>}
                </span>
              </Link>
              <LevelSelect unit={u} owned={owned} dispatch={dispatch} />
            </li>
          );
        })}
      </ul>
      {found.length === 0 && <p>No costume matches these filters.</p>}
    </main>
  );
}
