import { useTeamdex } from '../context.ts';
import { Link, useQuery } from '../router.tsx';
import { AttributeFilters, ClearFilters, MineFilter, passes, SearchBox } from '../ui/Filters.tsx';
import { ElementIcon, Portrait } from '../ui/Picture.tsx';
import { matches, spOf, type Unit } from '../units.ts';

const SORTS = {
  character: 'Character',
  level: 'My level, best first',
  name: 'Costume name',
  sp: 'Lowest SP first',
} as const;

function sorted(units: readonly Unit[], by: string | null): readonly Unit[] {
  if (by === 'name') return units.toSorted((a, b) => a.costume.localeCompare(b.costume));
  if (by === 'level') return units.toSorted((a, b) => (b.mine ? b.level : -1) - (a.mine ? a.level : -1));
  if (by === 'sp') return units.toSorted((a, b) => (spOf(a) ?? 99) - (spOf(b) ?? 99));
  return units;
}

export function Costumes() {
  const { units, save } = useTeamdex();
  const { query, setQuery } = useQuery();
  const sp = query.get('sp');
  const by = query.get('sort');
  const mine = query.get('mine');
  const found = units.filter(
    (u) =>
      passes(query, u) &&
      (mine === null || (mine === 'yes') === u.mine) &&
      (sp === null || String(spOf(u)) === sp) &&
      matches(query.get('q') ?? '', `${u.character} ${u.costume}`),
  );
  return (
    <div className="app">
      <div className="filters">
        <SearchBox label="Costume or character" />
        <AttributeFilters />
        <MineFilter missing />
        <label>
          SP{' '}
          <select
            value={sp ?? ''}
            onChange={(e) => {
              setQuery({ sp: e.target.value });
            }}
          >
            <option value="">Any</option>
            {['0', '1', '2', '3', '4', '5', '6', '7'].map((n) => (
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
        {found.length} {found.length === 1 ? 'costume' : 'costumes'} <ClearFilters />{' '}
        <Link to="/mine">{Object.keys(save.owned).length > 0 ? 'Update my levels' : 'Fill in the ones I have'}</Link>
      </p>
      <ul className="grid">
        {sorted(found, by).map((u) => {
          const cost = spOf(u);
          return (
            <li key={u.id} data-costume={u.id}>
              <Link to={`/characters/${u.slug}?costume=${u.id}`} className="tile">
                <span className="art" data-element={u.attributes?.element}>
                  <Portrait unit={u} lazy />
                  {u.attributes && <ElementIcon element={u.attributes.element} />}
                  {u.mine && <b className="level">+{save.owned[u.id]}</b>}
                </span>
                <span className="tile-name">{u.costume}</span>
                <span className="tile-info">
                  <span>{u.character}</span>
                  {cost !== null && <span>{cost} SP</span>}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
      {found.length === 0 && <p>No costume matches these filters.</p>}
    </div>
  );
}
