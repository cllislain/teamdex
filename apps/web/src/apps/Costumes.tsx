import { useTeamdex } from '../context.ts';
import { Link, useQuery } from '../router.tsx';
import { AttributeFilters, Choice, ClearFilters, passes, SearchBox } from '../ui/Filters.tsx';
import { LevelSelect } from '../ui/LevelSelect.tsx';
import { ElementIcon, Portrait } from '../ui/Picture.tsx';
import { matches, spOf, type Mine, type Unit } from '../units.ts';

const SORTS = { character: 'Character', name: 'Costume name', sp: 'Lowest SP first', level: 'My level' } as const;

function sorted(units: readonly Unit[], by: string | null, mine: Mine): readonly Unit[] {
  if (by === 'name') return units.toSorted((a, b) => a.costume.localeCompare(b.costume));
  if (by === 'sp') return units.toSorted((a, b) => (spOf(a, mine) ?? 99) - (spOf(b, mine) ?? 99));
  if (by === 'level') return units.toSorted((a, b) => (mine.owned[b.id] ?? -1) - (mine.owned[a.id] ?? -1));
  return units;
}

export function Costumes() {
  const { units, save } = useTeamdex();
  const { owned } = save;
  const { query, setQuery } = useQuery();
  const have = query.get('have');
  const sp = query.get('sp');
  const by = query.get('sort');
  const found = units.filter(
    (u) =>
      passes(query, u) &&
      (have === null || u.id in owned === (have === 'yes')) &&
      (sp === null || String(spOf(u, save)) === sp) &&
      matches(query.get('q') ?? '', `${u.character} ${u.costume}`),
  );
  return (
    <div className="app">
      <div className="filters">
        <SearchBox label="Costume or character" />
        <AttributeFilters />
        <Choice
          name="have"
          label="Owned"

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
        {found.length} {found.length === 1 ? 'costume' : 'costumes'}. You own {Object.keys(owned).length} of{' '}
        {units.length}. <ClearFilters />
      </p>
      <ul className="grid">
        {sorted(found, by, save).map((u) => {
          const cost = spOf(u, save);
          return (
            <li key={u.id}>
              <Link to={`/characters/${u.slug}?costume=${u.id}`} className="tile">
                <span className="art" data-element={u.attributes?.element}>
                  <Portrait unit={u} lazy />
                  {u.attributes && <ElementIcon element={u.attributes.element} />}
                </span>
                <span className="tile-name">{u.costume}</span>
                <span className="tile-info">
                  <span>{u.character}</span>
                  {cost !== null && <span>{cost} SP</span>}
                </span>
              </Link>
              <LevelSelect unit={u} />
            </li>
          );
        })}
      </ul>
      {found.length === 0 && <p>No costume matches these filters.</p>}
    </div>
  );
}
