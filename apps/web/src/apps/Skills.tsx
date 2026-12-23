import { brownDust2 as pack, linesAt } from '@teamdex/game-brown-dust-2';
import { useTeamdex } from '../context.ts';
import { Link, useQuery } from '../router.tsx';
import { AttributeFilters, ClearFilters, MineFilter, passes, SearchBox } from '../ui/Filters.tsx';
import { Portrait } from '../ui/Picture.tsx';
import { Buffs } from '../ui/Buffs.tsx';
import { SkillText } from '../ui/SkillText.tsx';
import { useView, ViewChoice } from '../ui/View.tsx';
import { matches, spOf } from '../units.ts';

/** Finds costumes by what they do. */
export function Skills() {
  const { units } = useTeamdex();
  const { query, setQuery } = useQuery();
  const gives = query.get('gives');
  const target = query.get('target');
  const view = useView('skills', 'details');
  const found = units.filter(
    (u) =>
      u.skill !== null &&
      passes(query, u) &&
      (!query.has('mine') || u.mine) &&
      (gives === null || u.skill.gives?.includes(gives) === true) &&
      (target === null || u.skill.target === target) &&
      matches(query.get('q') ?? '', `${u.name} ${u.skill.skill ?? ''} ${u.skill.does.join(' ')}`),
  );
  return (
    <div className="app">
      <div className="filters">
        <ViewChoice app="skills" view={view} />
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
        <MineFilter />
      </div>
      <p className="count">
        {found.length} {found.length === 1 ? 'skill' : 'skills'} <ClearFilters />
      </p>
      {view === 'grid' && (
        <ul className="grid">
          {found.map((u) => (
            <li key={u.id} data-costume={u.id}>
              <Link
                to={`/characters/${u.slug}?costume=${u.id}`}
                className="tile"
                title={u.skill ? linesAt(u.skill, u.level).join('\n') : undefined}
              >
                <span className="art" data-element={u.attributes?.element}>
                  <Portrait unit={u} lazy />
                </span>
                <span className="tile-name">{u.costume}</span>
                <span className="tile-info">
                  <span>{u.character}</span>
                  <span>{spOf(u) ?? '?'} SP</span>
                </span>
                {u.skill?.gives && (
                  <span className="tile-info">
                    <Buffs ids={u.skill.gives} />
                  </span>
                )}
              </Link>
            </li>
          ))}
        </ul>
      )}
      <ul className="skill-list" hidden={view === 'grid'}>
        {(view === 'grid' ? [] : found).map((u) => (
          <li key={u.id} data-costume={u.id}>
            <span className="art" data-element={u.attributes?.element}>
              <Portrait unit={u} lazy />
            </span>
            <div>
              <Link to={`/characters/${u.slug}?costume=${u.id}`}>
                {u.character}, {u.costume}
              </Link>
              {u.skill && <SkillText skill={u.skill} level={u.level} note={false} />}
            </div>
            <span className="muted">
              +{u.level}, {spOf(u) ?? '?'} SP
            </span>
          </li>
        ))}
      </ul>
      {found.length === 0 && <p>No skill matches these filters.</p>}
    </div>
  );
}
