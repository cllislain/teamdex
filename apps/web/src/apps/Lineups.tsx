import { brownDust2 as pack, lineups, lineupSource, type Lineup } from '@teamdex/game-brown-dust-2';
import { useMemo } from 'react';
import { useTeamdex } from '../context.ts';
import { playTeam } from '../fighters.ts';
import { arrange } from '../formation.ts';
import { Link, useQuery } from '../router.tsx';
import { Choice, ClearFilters, MineFilter, SearchBox } from '../ui/Filters.tsx';
import { Portrait } from '../ui/Picture.tsx';
import { useView, ViewChoice, type View } from '../ui/View.tsx';
import { short } from '../scene/short.ts';
import { newTeam } from '../save.ts';
import { matches } from '../units.ts';

function Team({ lineup, damage, view }: { lineup: Lineup; damage: number; view: View }) {
  const { save, byId, dispatch } = useTeamdex();
  const hasList = Object.keys(save.owned).length > 0;
  const copy = () => {
    const slots = arrange(
      lineup.members.map((m) => m.unitId),
      byId,
    );
    dispatch({ type: 'new-team', id: crypto.randomUUID(), name: lineup.name, slots });
    dispatch({ type: 'say', text: `${lineup.name} is on your shelf.`, go: { label: 'Open team', to: '/teams' } });
  };
  const have = lineup.members.filter((m) => byId.get(m.unitId)?.mine).length;
  if (view === 'grid') {
    return (
      <li className="lineup compact">
        <h3>{lineup.name}</h3>
        <ol className="lineup-members">
          {lineup.members.map((m) => {
            const unit = byId.get(m.unitId);
            if (!unit) return null;
            return (
              <li key={m.unitId} data-costume={m.unitId}>
                <Link
                  to={`/characters/${unit.slug}?costume=${unit.id}`}
                  title={unit.name}
                  aria-label={unit.name}
                  className={hasList && !unit.mine ? 'missing' : undefined}
                >
                  <span className="art" data-element={unit.attributes?.element}>
                    <Portrait unit={unit} lazy />
                    {unit.mine && <b className="level">+{unit.level}</b>}
                  </span>
                </Link>
              </li>
            );
          })}
        </ol>
        <div className="lineup-head">
          <span>
            <strong>{short(damage)}</strong>
            <small className="muted">
              {' '}
              {lineup.kind === 'physical' ? 'Physical' : 'Magic'}
              {hasList && have < lineup.members.length && `, ${lineup.members.length - have} missing`}
            </small>
          </span>
          <button type="button" aria-label={`Copy ${lineup.name} to my teams`} onClick={copy}>
            Copy
          </button>
        </div>
      </li>
    );
  }
  return (
    <li className="lineup">
      <div className="lineup-head">
        <h3>{lineup.name}</h3>
        <button type="button" className="main" onClick={copy}>
          Copy to my teams
        </button>
      </div>
      <ol className="lineup-members">
        {lineup.members.map((m) => {
          const unit = byId.get(m.unitId);
          if (!unit) return null;
          return (
            <li key={m.unitId} data-costume={m.unitId}>
              <Link
                to={`/characters/${unit.slug}?costume=${unit.id}`}
                title={unit.name}
                className={hasList && !unit.mine ? 'missing' : undefined}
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
                {unit.mine && `, yours +${save.owned[unit.id] ?? 0}`}
              </small>
            </li>
          );
        })}
      </ol>
      <p className="muted">
        {lineup.kind === 'physical' ? 'Physical' : 'Magic'}. {lineup.opening} SP on turn 1. About {short(damage)} in
        your fight{hasList && ', at your levels'}.{' '}
        {hasList &&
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
  const view = useView('lineups', 'grid');
  // Each one plays the fight set in Battle, with his own levels.
  const damage = useMemo(() => {
    const start = pack.sharedResource?.start ?? 0;
    const play = (l: Lineup) => {
      const slots = arrange(
        l.members.map((m) => m.unitId),
        byId,
      );
      return playTeam({ ...newTeam(l.id, l.name), slots }, byId, save, start).total;
    };
    return new Map(lineups.map((l) => [l.id, play(l)]));
  }, [byId, save]);
  const isRanked = query.get('sort') === 'damage';
  const matching = lineups.filter(
    (l) =>
      (kind === null || l.kind === kind) &&
      (!query.has('mine') || l.members.every((m) => byId.get(m.unitId)?.mine)) &&
      matches(query.get('q') ?? '', `${l.name} ${l.members.map((m) => byId.get(m.unitId)?.name ?? '').join(' ')}`),
  );
  const found = isRanked ? matching.toSorted((a, b) => (damage.get(b.id) ?? 0) - (damage.get(a.id) ?? 0)) : matching;
  return (
    <div className="app">
      <div className="filters">
        <ViewChoice app="lineups" view={view} />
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
        <Choice name="sort" label="Sort" options={[['damage', 'Strongest for me']]} />
      </div>
      <p className="count">
        {found.length} {found.length === 1 ? 'team' : 'teams'} <ClearFilters />
      </p>
      <ul className={view === 'grid' ? 'lineups many' : 'lineups'}>
        {found.map((l) => (
          <Team key={l.id} lineup={l} damage={damage.get(l.id) ?? 0} view={view} />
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
