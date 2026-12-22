import { Link, useAddress } from '../router.tsx';
import type { Save } from '../save.ts';
import { AttributeFilters, Choice, ClearFilters, passes, SearchBox } from '../ui/Filters.tsx';
import { ElementIcon, Portrait, Stars } from '../ui/Picture.tsx';
import { matches, type Character } from '../units.ts';

interface Props {
  readonly characters: readonly Character[];
  readonly owned: Save['owned'];
}

export function Characters({ characters, owned }: Props) {
  const { query } = useAddress();
  const have = query.get('have');
  const count = (c: Character) => c.costumes.filter((u) => u.id in owned).length;
  const shown = characters.filter(
    (c) =>
      passes(query, c) &&
      (have === null || count(c) > 0 === (have === 'yes')) &&
      matches(query.get('q') ?? '', `${c.name} ${c.costumes.map((u) => u.costume).join(' ')}`),
  );
  return (
    <main>
      <h1>Characters</h1>
      <div className="filters">
        <SearchBox query={query} label="Name or costume" />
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
      </div>
      <p className="count">
        {shown.length} {shown.length === 1 ? 'character' : 'characters'} <ClearFilters query={query} />
      </p>
      <ul className="grid">
        {shown.map((c) => {
          const mine = count(c);
          return (
            <li key={c.slug}>
              <Link to={`/characters/${c.slug}`} className="tile">
                <span className="art">
                  {c.costumes[0] && <Portrait unit={c.costumes[0]} lazy />}
                  {c.attributes && <ElementIcon element={c.attributes.element} />}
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
    </main>
  );
}
