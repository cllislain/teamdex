import { useTeamdex } from '../context.ts';
import { Icon } from '../desk/icons.tsx';
import { Link, useQuery } from '../router.tsx';
import { AttributeFilters, Choice, ClearFilters, MineFilter, passes, SearchBox } from '../ui/Filters.tsx';
import { ElementIcon, Portrait, Stars } from '../ui/Picture.tsx';
import { matches } from '../units.ts';

export function Characters() {
  const { characters, save } = useTeamdex();
  const { favourites } = save;
  const { query } = useQuery();
  const have = query.get('have');
  const shown = characters.filter(
    (c) =>
      passes(query, c) &&
      (!query.has('mine') || c.costumes.some((u) => u.mine)) &&
      (have === null || favourites.includes(c.slug)) &&
      matches(query.get('q') ?? '', `${c.name} ${c.costumes.map((u) => u.costume).join(' ')}`),
  );
  return (
    <div className="app">
      <div className="filters">
        <SearchBox label="Name or costume" />
        <AttributeFilters />
        <MineFilter />
        <Choice
          name="have"
          label="Which ones"

          options={[['star', 'Favourites']]}
        />
      </div>
      <p className="count">
        {shown.length} {shown.length === 1 ? 'character' : 'characters'} <ClearFilters />
      </p>
      <ul className="grid">
        {shown.map((c) => (
          <li key={c.slug} data-costume={c.costumes[0]?.id}>
            <Link to={`/characters/${c.slug}`} className="tile">
              <span className="art" data-element={c.attributes?.element}>
                {c.costumes[0] && <Portrait unit={c.costumes[0]} lazy />}
                {c.attributes && <ElementIcon element={c.attributes.element} />}
                {favourites.includes(c.slug) && <Icon sign="star" className="is-favourite" />}
              </span>
              <span className="tile-name">{c.name}</span>
              <span className="tile-info">
                <Stars count={c.stars} />
                <span>
                  {Object.keys(save.owned).length > 0
                    ? `${c.costumes.filter((u) => u.mine).length} of ${c.costumes.length} costumes`
                    : c.costumes.length === 1
                      ? '1 costume'
                      : `${c.costumes.length} costumes`}
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
      {shown.length === 0 && <p>Nobody matches these filters.</p>}
    </div>
  );
}
