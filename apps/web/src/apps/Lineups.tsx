import { lineups, lineupSource, type Lineup } from '@teamdex/game-brown-dust-2';
import { useTeamdex } from '../context.ts';
import { arrange } from '../formation.ts';
import { Link, useQuery } from '../router.tsx';
import { Choice, ClearFilters, MineFilter, SearchBox } from '../ui/Filters.tsx';
import { Portrait } from '../ui/Picture.tsx';
import { matches } from '../units.ts';

function Team({ lineup }: { lineup: Lineup }) {
  const { save, byId, dispatch, open } = useTeamdex();
  const { owned } = save;
  const have = lineup.members.filter((m) => m.unitId in owned).length;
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
          return (
            <li key={m.unitId}>
              <Link
                to={`/characters/${unit.slug}?costume=${unit.id}`}
                title={unit.name}
                className={Object.keys(owned).length > 0 && !(unit.id in owned) ? 'missing' : undefined}
              >
                <span className="art" data-element={unit.attributes?.element}>
                  <Portrait unit={unit} lazy />
                </span>
                <strong>{unit.character}</strong>
                <small>{unit.costume}</small>
              </Link>
              <small>
                +{m.level}
                {m.burst > 0 && ` Burst ${m.burst}`}
              </small>
            </li>
          );
        })}
      </ol>
      <p className="muted">
        {lineup.kind === 'physical' ? 'Physical' : 'Magic'}. {lineup.opening} SP on turn 1.{' '}
        {Object.keys(owned).length > 0 &&
          (have === lineup.members.length ? 'You have everyone.' : `You have ${have} of ${lineup.members.length}.`)}
      </p>
    </li>
  );
}

/** Teams other people run. */
export function Lineups() {
  const { byId, save } = useTeamdex();
  const { query } = useQuery();
  const kind = query.get('kind');
  const found = lineups.filter(
    (l) =>
      (kind === null || l.kind === kind) &&
      (!query.has('mine') || l.members.every((m) => m.unitId in save.owned)) &&
      matches(query.get('q') ?? '', `${l.name} ${l.members.map((m) => byId.get(m.unitId)?.name ?? '').join(' ')}`),
  );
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
        <MineFilter text="I have everyone" />
      </div>
      <p className="count">
        {found.length} {found.length === 1 ? 'team' : 'teams'} <ClearFilters />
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
