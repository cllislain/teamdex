import { brownDust2 as pack } from '@teamdex/game-brown-dust-2';
import { useTeamdex } from '../context.ts';
import { Link, useQuery } from '../router.tsx';
import { AttributeFilters, Choice, ClearFilters, passes, SearchBox } from '../ui/Filters.tsx';
import { Portrait } from '../ui/Picture.tsx';
import { SkillText } from '../ui/SkillText.tsx';
import { matches, spOf } from '../units.ts';

/** Finds costumes by what they do. */
export function Skills() {
  const { units, save } = useTeamdex();
  const { query, setQuery } = useQuery();
  const gives = query.get('gives');
  const target = query.get('target');
  const have = query.get('have');
  const found = units.filter(
    (u) =>
      u.skill !== null &&
      passes(query, u) &&
      (have === null || u.id in save.owned) &&
      (gives === null || u.skill.gives?.includes(gives) === true) &&
      (target === null || u.skill.target === target) &&
      matches(query.get('q') ?? '', `${u.name} ${u.skill.skill ?? ''} ${u.skill.does.join(' ')}`),
  );
  return (
    <div className="app">
      <div className="filters">
        <SearchBox label="Any word in a skill" />
        <label>
          Gives{' '}
          <select
            value={gives ?? ''}
            onChange={(e) => {
              setQuery({ gives: e.target.value });
            }}
          >
            <option value="">Anything</option>
            {pack.buffCategories.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Aims at{' '}
          <select
            value={target ?? ''}
            onChange={(e) => {
              setQuery({ target: e.target.value });
            }}
          >
            <option value="">Anyone</option>
            <option value="front">First enemy</option>
            <option value="skip">Past the first enemy</option>
            <option value="team">Whole team</option>
            <option value="self">Self</option>
          </select>
        </label>
        <AttributeFilters />
        <Choice name="have" label="Owned" options={[['yes', 'Owned']]} />
      </div>
      <p className="count">
        {found.length} {found.length === 1 ? 'skill' : 'skills'} <ClearFilters />
      </p>
      <ul className="skill-list">
        {found.slice(0, 80).map((u) => (
          <li key={u.id}>
            <span className="art" data-element={u.attributes?.element}>
              <Portrait unit={u} lazy />
            </span>
            <div>
              <Link to={`/characters/${u.slug}?costume=${u.id}`}>
                {u.character}, {u.costume}
              </Link>
              {u.skill && <SkillText skill={u.skill} level={save.owned[u.id] ?? 5} note={false} />}
            </div>
            <span className="muted">
              {spOf(u, save) ?? '?'} SP{u.id in save.owned ? ` at +${save.owned[u.id] ?? 0}` : ''}
            </span>
          </li>
        ))}
      </ul>
      {found.length > 80 && <p className="muted">The first 80. Filter to see the rest.</p>}
      {found.length === 0 && <p>No skill matches these filters.</p>}
    </div>
  );
}
