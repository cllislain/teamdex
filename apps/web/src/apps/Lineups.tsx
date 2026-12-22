import { lineups, lineupSource, type Lineup } from '@teamdex/game-brown-dust-2';
import { useTeamdex } from '../context.ts';
import { arrange } from '../formation.ts';
import { Link, useQuery } from '../router.tsx';
import { Choice, ClearFilters, SearchBox } from '../ui/Filters.tsx';
import { Portrait } from '../ui/Picture.tsx';
import { matches, spOf } from '../units.ts';

function Team({ lineup }: { lineup: Lineup }) {
  const { byId, save, dispatch, open } = useTeamdex();
  const costs = lineup.members.map((m) => {
    const unit = byId.get(m.unitId);
    return unit ? spOf(unit, save) : null;
  });
  const missing = lineup.members.filter((m) => !(m.unitId in save.owned)).length;
  const mine = costs.reduce<number>((sum, c) => sum + (c ?? 0), 0);
  return (
    <li className="lineup">
      <div className="lineup-head">
        <h3>{lineup.name}</h3>
        <button
          type="button"
          className="main"
          onClick={() => {
            const slots = arrange(
              lineup.members.map((m) => m.unitId),
              byId,
            );
            dispatch({ type: 'new-team', id: crypto.randomUUID(), name: lineup.name, slots });
            open('/teams');
          }}
        >
          Copy to my teams
        </button>
      </div>
      <ol className="lineup-members">
        {lineup.members.map((m) => {
          const unit = byId.get(m.unitId);
          if (!unit) return null;
          const level = save.owned[m.unitId];
          return (
            <li key={m.unitId} className={level === undefined ? 'missing' : undefined}>
              <Link to={`/characters/${unit.slug}?costume=${unit.id}`} title={unit.name}>
                <span className="art" data-element={unit.attributes?.element}>
                  <Portrait unit={unit} lazy />
                </span>
                <strong>{unit.character}</strong>
                <small>{unit.costume}</small>
              </Link>
              <small>
                +{m.level}
                {m.burst > 0 && ` Burst ${m.burst}`}
                {level === undefined ? ', not owned' : `, yours +${level}`}
              </small>
            </li>
          );
        })}
      </ol>
      <p className="muted">
        {lineup.kind === 'physical' ? 'Physical' : 'Magic'}. {lineup.opening} SP on turn 1 as listed, {mine} at your
        levels. {missing === 0 ? 'You own all five.' : `${missing} missing.`}
      </p>
    </li>
  );
}

/** Teams other people run, with what the owner has of them. */
export function Lineups() {
  const { byId, save } = useTeamdex();
  const { query } = useQuery();
  const kind = query.get('kind');
  const own = query.get('have');
  const missing = (l: Lineup) => l.members.filter((m) => !(m.unitId in save.owned)).length;
  const found = lineups
    .filter(
      (l) =>
        (kind === null || l.kind === kind) &&
        (own === null || missing(l) <= Number(own)) &&
        matches(query.get('q') ?? '', `${l.name} ${l.members.map((m) => byId.get(m.unitId)?.name ?? '').join(' ')}`),
    )
    .toSorted((a, b) => missing(a) - missing(b));
  return (
    <div className="app">
      <div className="filters">
        <SearchBox label="Team, character or costume" />
        <Choice
          name="kind"
          label="Damage"
          options={[
            ['physical', 'Physical'],
            ['magic', 'Magic'],
          ]}
        />
        <Choice
          name="have"
          label="How much of it you own"
          options={[
            ['0', 'I own it'],
            ['1', '1 missing'],
            ['2', '2 missing'],
          ]}
        />
      </div>
      <p className="count">
        {found.length} {found.length === 1 ? 'team' : 'teams'}, the ones you can nearly build first <ClearFilters />
      </p>
      <ul className="lineups">
        {found.slice(0, 40).map((l) => (
          <Team key={l.id} lineup={l} />
        ))}
      </ul>
      {found.length === 0 && <p>No team matches.</p>}
      <p className="muted">
        From{' '}
        <a href={lineupSource.url} target="_blank" rel="noreferrer">
          {lineupSource.title}
        </a>
        , {lineupSource.checked}. The places on the board are teamdex&apos;s own suggestion.
      </p>
    </div>
  );
}
