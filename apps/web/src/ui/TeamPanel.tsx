import { buffCoverage } from '@teamdex/core';
import { brownDust2 as pack } from '@teamdex/game-brown-dust-2';
import { useTeamdex } from '../context.ts';
import { Link, useQuery } from '../router.tsx';
import type { SavedTeam } from '../save.ts';
import type { Action } from '../state.ts';
import { toTeam, turnOne } from '../team-rules.ts';
import { spOf } from '../units.ts';
import { BestOrder } from './BestOrder.tsx';
import { Buffs } from './Buffs.tsx';
import { Portrait } from './Picture.tsx';
import { PlacePicker } from './PlacePicker.tsx';

interface Props {
  readonly team: SavedTeam;
}

function TurnOne({ team }: Props) {
  const { byId: units, dispatch } = useTeamdex();
  if (team.slots.length === 0) return null;
  const { start, spent, short, unknown, holdBack } = turnOne(pack, units, team, (id) => {
    const unit = units.get(id);
    return unit ? spOf(unit) : null;
  });
  const verdict = short > 0 ? `, ${short} short` : unknown.length === 0 ? ', fits' : '';
  return (
    <section aria-live="polite">
      <h3>Turn 1</h3>
      <p className={short > 0 ? 'verdict bad' : 'verdict'}>
        {spent} of {start} SP{verdict}
      </p>
      {unknown.length > 0 && <p className="muted">SP not known yet: {unknown.map((u) => u.costume).join(', ')}.</p>}
      {holdBack && (
        <button
          type="button"
          onClick={() => {
            dispatch({ type: 'hold', unitId: holdBack.id });
          }}
        >
          Hold {holdBack.character} until turn 3
        </button>
      )}
    </section>
  );
}

function Order({ team }: Props) {
  const { byId: units, dispatch } = useTeamdex();
  const acting = team.slots.filter((s) => !team.held.includes(s.unitId));
  return (
    <section>
      <div className="lineup-head">
        <h3>Action order</h3>
        <BestOrder team={team} />
      </div>
      {team.slots.length === 0 && <p className="muted">Nobody on the team yet.</p>}
      <ol className="order">
        {team.slots.map((slot, i) => {
          const unit = units.get(slot.unitId);
          if (!unit) return null;
          const waits = team.held.includes(unit.id);
          const tools = [
            ['↑', `${unit.character} acts earlier`, i === 0, { type: 'reorder', unitId: unit.id, by: -1 }],
            [
              '↓',
              `${unit.character} acts later`,
              i === team.slots.length - 1,
              { type: 'reorder', unitId: unit.id, by: 1 },
            ],
            ['Hold', `Hold ${unit.character} until turn 3`, false, { type: 'hold', unitId: unit.id }],
            ['×', `Take ${unit.character} off`, false, { type: 'take-off', unitId: unit.id }],
          ] as const satisfies readonly (readonly [string, string, boolean, Action])[];
          return (
            <li key={unit.id} data-costume={unit.id} className={waits ? 'waits' : undefined}>
              <span className="turn">{waits ? '–' : acting.indexOf(slot) + 1}</span>
              <Portrait unit={unit} className="small" />
              <span className="who">
                <Link to={`/characters/${unit.slug}?costume=${unit.id}`}>{unit.character}</Link>
                <small>
                  {waits ? 'Waits until turn 3' : unit.costume} +{unit.level}
                </small>
              </span>
              <span className="cost">{spOf(unit) ?? '?'} SP</span>
              <span className="tools">
                {tools.map(([text, label, disabled, action]) => (
                  <button
                    key={text}
                    type="button"
                    aria-label={label}
                    title={label}
                    disabled={disabled}
                    aria-pressed={action.type === 'hold' ? waits : undefined}
                    onClick={() => {
                      dispatch(action);
                    }}
                  >
                    {text}
                  </button>
                ))}
              </span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

function Coverage({ team }: Props) {
  const { byId: units } = useTeamdex();
  const { query, setQuery } = useQuery();
  const wanted = query.get('gives');
  const given = new Map([...units.values()].map((u) => [u.id, u.skill?.gives ?? []]));
  const known = team.slots.filter((s) => units.get(s.unitId)?.skill);
  if (known.length === 0) return null;
  const { covered, gaps } = buffCoverage(pack, toTeam(team.slots, team.modeId), given);
  const unchecked = team.slots.length - known.length;
  return (
    <section>
      <h3>Buffs</h3>
      <table>
        <tbody>
          {covered.map((buff) => (
            <tr key={buff.categoryId}>
              <th scope="row" className="with-picture">
                <Buffs ids={[buff.categoryId]} /> {buff.name}
              </th>
              <td>{buff.providers.map((id) => units.get(id)?.character).join(', ')}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {gaps.length > 0 && (
        <>
          <p className="muted">Missing. Pick one to see who gives it.</p>
          <div className="row gaps">
            {gaps.map(({ categoryId: id, name }) => (
              <button
                key={id}
                type="button"
                aria-pressed={wanted === id}
                onClick={() => {
                  setQuery({ gives: wanted === id ? null : id });
                  document.getElementById('pool')?.scrollIntoView({ block: 'nearest' });
                }}
              >
                <Buffs ids={[id]} /> {name}
              </button>
            ))}
          </div>
        </>
      )}
      {unchecked > 0 && (
        <p className="muted">
          {unchecked} not counted, because {unchecked === 1 ? 'its skill is' : 'their skills are'} not listed anywhere
          yet.
        </p>
      )}
    </section>
  );
}

export function TeamPanel(props: Props) {
  return (
    <aside className="team-panel" aria-label="Team check">
      <TurnOne {...props} />
      <Order {...props} />
    </aside>
  );
}

export function TeamExtras(props: Props) {
  return (
    <aside className="team-extras" aria-label="Buffs and place">
      <Coverage {...props} />
      <PlacePicker {...props} />
    </aside>
  );
}
