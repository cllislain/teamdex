import { useTeamdex } from '../context.ts';
import { Icon } from '../desk/icons.tsx';
import { Link, useQuery } from '../router.tsx';
import { AttributeFilters, Choice, ClearFilters, passes, SearchBox } from '../ui/Filters.tsx';
import { ElementIcon, Portrait, Stars } from '../ui/Picture.tsx';
import { matches, type Character } from '../units.ts';

export function Characters() {
  const { characters, save } = useTeamdex();
  const { owned, favourites } = save;
  const { query } = useQuery();
  const have = query.get('have');
  const count = (c: Character) => c.costumes.filter((u) => u.id in owned).length;
  const shown = characters.filter(
    (c) =>
      passes(query, c) &&
      (have === null || (have === 'star' ? favourites.includes(c.slug) : count(c) > 0 === (have === 'yes'))) &&
      matches(query.get('q') ?? '', `${c.name} ${c.costumes.map((u) => u.costume).join(' ')}`),
  );
  return (
    <div className="app">
      <div className="filters">
        <SearchBox label="Name or costume" />
        <AttributeFilters />
        <Choice
          name="have"
          label="Owned"

          options={[
            ['yes', 'Owned'],
            ['no', 'Not owned'],
            ['star', 'Favourites'],
          ]}
        />
      </div>
      <p className="count">
        {shown.length} {shown.length === 1 ? 'character' : 'characters'} <ClearFilters />
      </p>
      <ul className="grid">
        {shown.map((c) => {
          const mine = count(c);
          return (
            <li key={c.slug}>
              <Link to={`/characters/${c.slug}`} className="tile">
                <span className="art" data-element={c.attributes?.element}>
                  {c.costumes[0] && <Portrait unit={c.costumes[0]} lazy />}
                  {c.attributes && <ElementIcon element={c.attributes.element} />}
                  {favourites.includes(c.slug) && <Icon sign="star" className="is-favourite" />}
                </span>
                <span className="tile-name">{c.name}</span>
                <span className="tile-info">
                  <Stars count={c.stars} />
                  <span
                    className={mine > 0 ? 'mine' : undefined}
                    title={`${mine} of ${c.costumes.length} costumes owned`}
                  >
                    {mine}/{c.costumes.length}
                  </span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
      {shown.length === 0 && <p>Nobody matches these filters.</p>}
    </div>
  );
}
