import { buffCoverage } from '@teamdex/core';
import { brownDust2 as pack } from '@teamdex/game-brown-dust-2';
import type { CSSProperties, Dispatch } from 'react';
import type { SavedTeam } from '../save.ts';
import type { Action, State } from '../state.ts';
import { toTeam, turnOne } from '../team-rules.ts';
import { elementOfUnit, type AppUnit } from '../units.ts';
import { DownIcon, UpIcon } from './icons.tsx';
import { Portrait } from './Portrait.tsx';

interface Props {
  readonly state: State;
  readonly team: SavedTeam;
  readonly units: ReadonlyMap<string, AppUnit>;
  readonly dispatch: Dispatch<Action>;
}

function Verdict({ team, units, dispatch }: Props) {
  const { start, spent, short, unknown, holdBack } = turnOne(pack, units, team);
  const [first] = unknown;
  let title = 'Turn 1 fits';
  let text = `The team spends ${spent} SP and a fight starts with ${start}.`;
  if (team.slots.length === 0) {
    title = 'Nobody on the mat yet';
    text = 'Drag someone up from your units to start.';
  } else if (short > 0) title = `${short} SP short on turn 1`;
  else if (first) title = "Can't check turn 1 yet";
  if (first) {
    const who = unknown.length === 1 ? `${first.costume} isn't` : `${unknown.length} units isn't`;
    text = `${spent} of ${start} SP used so far. The SP cost of ${who} known yet.`;
  }
  const cells = Math.max(start, spent);
  const acting = team.slots.filter((s) => !team.held.includes(s.unitId)).flatMap((s) => units.get(s.unitId) ?? []);
  const paid = acting.flatMap((u) => Array.from({ length: u.sp ?? 0 }, (_, i) => ({ unit: u, first: i === 0 })));

  return (
    <section className="verdict" aria-live="polite">
      <h2 className={short > 0 ? 'bad' : undefined}>{title}</h2>
      <p>{text}</p>
      <div
        className="sp"
        role="img"
        aria-label={`${spent} of ${start} SP used`}
        style={{ '--cells': cells } as CSSProperties}
      >
        {Array.from({ length: cells }, (_, i) => {
          const cell = paid[i];
          if (!cell) return <i key={i} />;
          const kind = `${i < start ? 'on' : 'over'}${cell.first ? ' first' : ''}`;
          return <i key={i} className={kind} title={`${cell.unit.character}: ${cell.unit.sp ?? 0} SP`} />;
        })}
      </div>
      {holdBack && (
        <button
          type="button"
          className="btn primary"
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

function Order({ state, team, units, dispatch }: Props) {
  const acting = team.slots.filter((s) => !team.held.includes(s.unitId));
  return (
    <section>
      <h2>Action order</h2>
      <ol className="order">
        {team.slots.map((slot, i) => {
          const unit = units.get(slot.unitId);
          if (!unit) return null;
          const waits = team.held.includes(unit.id);
          return (
            <li key={unit.id} className={waits ? 'held' : undefined}>
              <span className="turn">{waits ? '–' : acting.indexOf(slot) + 1}</span>
              <button
                type="button"
                className="who"
                aria-pressed={state.selected === unit.id}
                onClick={() => {
                  dispatch({ type: 'select', unitId: unit.id });
                }}
              >
                <span>{unit.character}</span>
                <small>{waits ? 'Waits until turn 3' : unit.costume}</small>
              </button>
              <span className="cost">{unit.sp === null ? '–' : `${unit.sp} SP`}</span>
              <button
                type="button"
                className="ico"
                aria-label={`${unit.character} acts earlier`}
                disabled={i === 0}
                onClick={() => {
                  dispatch({ type: 'reorder', unitId: unit.id, by: -1 });
                }}
              >
                <UpIcon />
              </button>
              <button
                type="button"
                className="ico"
                aria-label={`${unit.character} acts later`}
                disabled={i === team.slots.length - 1}
                onClick={() => {
                  dispatch({ type: 'reorder', unitId: unit.id, by: 1 });
                }}
              >
                <DownIcon />
              </button>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

function Buffs({ state, team, units, dispatch }: Props) {
  const given = new Map([...units.values()].map((u) => [u.id, u.kit?.buffs ?? []]));
  const { covered, gaps } = buffCoverage(pack, toTeam(team.slots), given);
  const unchecked = team.slots.filter((s) => units.get(s.unitId)?.kit === null).length;
  const missing = gaps.map((g) => g.name).join(', ');
  return (
    <section>
      <h2>Buffs on this team</h2>
      <ul className="buffs">
        {covered.map((buff) => (
          <li key={buff.categoryId}>
            <button
              type="button"
              aria-pressed={state.raised === buff.categoryId}
              onClick={() => {
                dispatch({ type: 'raise', buffId: buff.categoryId });
              }}
            >
              <span>{buff.name}</span>
              <small>{buff.providers.map((id) => units.get(id)?.character).join(', ')}</small>
            </button>
          </li>
        ))}
      </ul>
      <p className="gaps">{missing === '' ? 'Every buff type is covered.' : `Nobody brings ${missing}.`}</p>
      {unchecked > 0 && (
        <p className="gaps">
          {unchecked === 1 ? 'One unit is' : `${unchecked} units are`} not counted: skills not checked yet.
        </p>
      )}
    </section>
  );
}

function Detail({ state, team, units, dispatch }: Props) {
  const unit = state.selected === null ? undefined : units.get(state.selected);
  if (!unit) {
    return (
      <section>
        <p className="gaps">Pick a unit to see what it does.</p>
      </section>
    );
  }
  const element = elementOfUnit(unit);
  const placed = team.slots.some((s) => s.unitId === unit.id);
  const owned = state.save.owned.includes(unit.id);
  const does = unit.kit?.does ?? [
    unit.isNew ? 'New in your picture folder. Its name is not in the data yet.' : 'Skill numbers not checked yet',
  ];
  return (
    <section className="detail" aria-label="Selected unit">
      <Portrait unit={unit} />
      <div>
        <h2>
          {unit.character}
          <small>{unit.kit ? `${unit.costume}, numbers at +${unit.kit.level}` : unit.costume}</small>
        </h2>
        <p className="facts">
          {element ? (
            <>
              <i style={{ backgroundColor: element.color }} />
              {element.name}
            </>
          ) : (
            'Element not known yet'
          )}
          , {unit.sp === null ? 'SP not known yet' : `${unit.sp} SP`}
        </p>
        <ul>
          {does.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      </div>
      <div className="acts">
        {placed && (
          <>
            <button
              type="button"
              className="btn"
              onClick={() => {
                dispatch({ type: 'hold', unitId: unit.id });
              }}
            >
              {team.held.includes(unit.id) ? 'Act on turn 1' : 'Hold until turn 3'}
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => {
                dispatch({ type: 'take-off', unitId: unit.id });
              }}
            >
              Take off
            </button>
          </>
        )}
        <button
          type="button"
          className="btn"
          onClick={() => {
            dispatch({ type: 'own', unitId: unit.id });
          }}
        >
          {owned ? 'Remove from mine' : 'Add to mine'}
        </button>
      </div>
    </section>
  );
}

export function Panel(props: Props) {
  return (
    <aside className="panel" aria-label="Team check">
      <Verdict {...props} />
      <Order {...props} />
      <Buffs {...props} />
      <Detail {...props} />
    </aside>
  );
}
