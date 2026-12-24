import { picture } from '../edition.ts';
import { brownDust2 as pack, ELEMENTS, hasAdvantage, type ActionLog, type Choice } from '@teamdex/game-brown-dust-2';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useTeamdex } from '../context.ts';
import { useStillness } from '../desk/useDesk.ts';
import { playTeam } from '../fighters.ts';
import { Arena, type Step } from '../scene/arena.ts';
import { short } from '../scene/short.ts';
import type { BoardCard } from '../scene/card.ts';
import { pictureAt, placeOf } from '../scene/places.ts';
import { leadOf } from '../lead.ts';
import { currentTeam } from '../state.ts';
import { FoeEditor } from '../ui/FoeEditor.tsx';
import { BestOrder } from '../ui/BestOrder.tsx';
import { Helps } from '../ui/Helps.tsx';
import { LevelsNote, StatsNote } from '../ui/Level.tsx';
import { Meter } from '../ui/Meter.tsx';
import { Portrait } from '../ui/Picture.tsx';
import { StatsEditor } from '../ui/StatsEditor.tsx';
import { initials } from '../units.ts';

const NEXT: Readonly<Record<Choice, Choice>> = { skill: 'basic', basic: 'skip', skip: 'skill' };
const WHY = { sp: 'not enough SP', cooldown: 'on cooldown', unknown: 'SP not known' } as const;
const colour = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(`--${name}`).trim();

function Cell({ action, onClick }: { action: ActionLog | undefined; onClick: () => void }) {
  if (!action) return <td className="muted">Waits</td>;
  const did = action.did === 'skill' ? `Skill, ${action.cost} SP` : action.did === 'basic' ? 'Basic' : 'Skips';
  return (
    <td>
      <button type="button" className={`move ${action.did}`} title="Click to change" onClick={onClick}>
        <strong>{action.damage > 0 ? short(action.damage) : '–'}</strong>
        <small>
          {did}
          {action.why && `, ${WHY[action.why]}`}
        </small>
      </button>
    </td>
  );
}

/** Plays the open team turn by turn. */
export function Battle() {
  const { save, byId, dispatch, open } = useTeamdex();
  const still = useStillness();
  const team = currentTeam(save);
  const spStart = pack.sharedResource?.start ?? 0;
  const log = useMemo(() => playTeam(team, byId, save, spStart), [team, byId, save, spStart]);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [arena, setArena] = useState<Arena | null>(null);
  const [step, setStep] = useState(-1);
  const [fast, setFast] = useState(false);
  const [chosen, setChosen] = useState<string | null>(null);
  // Many teams take a moment to play, so then he has to ask.
  const [ranked, setRanked] = useState(save.teams.length <= 12);
  const editing = byId.get(chosen ?? '') ?? byId.get(team.slots.at(-1)?.unitId ?? '');

  const steps = useMemo(
    () =>
      log.turns.flatMap(({ turn, actions, ticks }): (Step & { turn: number })[] => [
        ...actions.map((a) => {
          const attacks = a.damage > 0;
          return {
            turn,
            id: a.id,
            kind:
              a.did === 'skip'
                ? ('skip' as const)
                : attacks
                  ? a.did === 'basic'
                    ? ('basic' as const)
                    : ('skill' as const)
                  : ('support' as const),
            hits: attacks ? a.hits : [],
            name: byId.get(a.id)?.skill?.skill ?? byId.get(a.id)?.costume ?? '',
          };
        }),
        ...ticks.map((t) => ({ turn, id: t.id, kind: 'tick' as const, hits: [t.damage], name: t.name })),
      ]),
    [log, byId],
  );
  const cards = useMemo(
    () =>
      team.slots.flatMap((slot): BoardCard[] => {
        const unit = byId.get(slot.unitId);
        if (!unit) return [];
        return [
          {
            id: unit.id,
            row: slot.row,
            col: slot.col,
            picture: unit.portrait,
            name: unit.character,
            initials: initials(unit.costume),
            colour: colour(`shell-${unit.attributes?.element ?? 'steel'}`),
          },
        ];
      }),
    [team.slots, byId],
  );

  useEffect(() => {
    if (!canvas.current) return;
    let made: Arena;
    try {
      made = new Arena(canvas.current);
    } catch (error) {
      console.warn('The 3D battle is off:', error);
      return;
    }
    made.onStep = setStep;
    setArena(made);
    return () => {
      made.dispose();
      setArena(null);
    };
  }, []);
  useEffect(() => {
    arena?.setTeam(cards);
  }, [arena, cards]);
  const lead = leadOf(team, byId);
  const place = placeOf(team.place, lead?.id, lead?.attributes?.element);
  useEffect(() => {
    arena?.go(place, picture('place', pictureAt(place, new Date().getHours())));
  }, [arena, place]);
  useEffect(() => {
    const { element } = save.fight;
    arena?.setFoe(colour('shell'), {
      title: 'Boss',
      line: element ? ELEMENTS[element].name : 'No element',
      print: `DEF ${save.fight.def}%   M.RES ${save.fight.mres}%`,
      shell: colour(`shell-${element ?? 'steel'}`),
      place: picture('place', pictureAt(place, 21)),
      portrait: null,
      emblem: element ? picture('emblem', ELEMENTS[element].emblem) : null,
    });
  }, [arena, save.fight, place, save.desk.accent]);
  useEffect(() => {
    arena?.setSpeed(fast ? 2.5 : 1);
  }, [arena, fast]);
  // Any change to the fight ends the show, because it would no longer match the numbers.
  useEffect(() => {
    arena?.stop();
  }, [arena, steps]);

  if (team.slots.length === 0) {
    return (
      <div className="app empty">
        <p>Nobody is on {team.name} yet.</p>
        <button
          type="button"
          className="main"
          onClick={() => {
            open('/teams');
          }}
        >
          Build the team
        </button>
      </div>
    );
  }
  const now = steps[step];
  const most = Math.max(1, ...log.byUnit.values());
  const plan = save.plans[team.id] ?? {};
  const advantage = team.slots.filter((s) =>
    hasAdvantage(byId.get(s.unitId)?.attributes?.element ?? null, save.fight.element),
  ).length;

  return (
    <div className="app battle">
      <div className="arena">
        <canvas ref={canvas} aria-hidden="true" />
        <div className="arena-top">
          <label>
            <span className="unseen">Team</span>
            <select
              value={team.id}
              onChange={(e) => {
                dispatch({ type: 'switch-team', id: e.target.value });
              }}
            >
              {save.teams.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </label>
          <p className="total">
            <strong>{short(log.total)}</strong> damage by turn {save.fight.lastTurn}
          </p>
        </div>
        <div className="arena-tools">
          <button
            type="button"
            className="main"
            disabled={!arena}
            onClick={() => {
              if (now) {
                arena?.stop();
                setStep(-1);
              } else arena?.play(steps, still);
            }}
          >
            {now ? 'Stop' : 'Play'}
          </button>
          <button
            type="button"
            aria-pressed={fast}
            onClick={() => {
              setFast(!fast);
            }}
          >
            Fast
          </button>
          <span role="status">{now ? `Turn ${now.turn}: ${byId.get(now.id)?.character ?? ''}, ${now.name}` : ''}</span>
        </div>
      </div>

      <div className="row">
        <BestOrder team={team} />
        {Object.keys(plan).length > 0 && (
          <button
            type="button"
            title="Forgets every move you changed for this team"
            onClick={() => {
              const { [team.id]: _, ...plans } = save.plans;
              dispatch({ type: 'set', part: { plans }, say: 'Everyone uses their skill whenever they can.' });
            }}
          >
            Forget my moves
          </button>
        )}
        <LevelsNote units={team.slots.flatMap((s) => byId.get(s.unitId) ?? [])} />
      </div>
      <div className="scroll-x">
        <table className="moves">
          <thead>
            <tr>
              <th scope="col">Acts</th>
              {log.turns.map((t) => (
                <th key={t.turn} scope="col">
                  Turn {t.turn}
                  <small>
                    {t.spBefore} → {t.spAfter} SP
                  </small>
                </th>
              ))}
              <th scope="col">Total</th>
            </tr>
          </thead>
          <tbody>
            {team.slots.map((s) => {
              const unit = byId.get(s.unitId);
              if (!unit) return null;
              const total = log.byUnit.get(unit.id) ?? 0;
              return (
                <tr key={unit.id} data-costume={unit.id}>
                  <th scope="row">
                    <button
                      type="button"
                      className="who-button"
                      aria-pressed={editing === unit}
                      title={`${unit.character}'s numbers`}
                      onClick={() => {
                        setChosen(unit.id);
                      }}
                    >
                      <Portrait unit={unit} className="tiny" />
                      {unit.character}
                    </button>
                  </th>
                  {log.turns.map((t) => (
                    <Cell
                      key={t.turn}
                      action={t.actions.find((a) => a.id === unit.id)}
                      onClick={() => {
                        const choice = NEXT[plan[`${t.turn} ${unit.id}`] ?? 'skill'];
                        dispatch({ type: 'plan', unitId: unit.id, turn: t.turn, choice });
                      }}
                    />
                  ))}
                  <td className="share">
                    {short(total)}
                    <Meter max={most} value={total} label={`${unit.character}'s share`} />
                  </td>
                </tr>
              );
            })}
            <tr>
              <th scope="row">Over time</th>
              {log.turns.map((t) => (
                <td key={t.turn}>{t.ticks.length > 0 ? short(t.ticks.reduce((a, b) => a + b.damage, 0)) : '–'}</td>
              ))}
              <td />
            </tr>
          </tbody>
        </table>
      </div>

      <div className="two">
        <section>
          <h3>The fight</h3>
          <FoeEditor battle />
          {save.fight.element && (
            <p className="muted">
              {advantage} of {team.slots.length} have the better element. Property damage only counts for them.
            </p>
          )}
        </section>
        {editing && (
          <section>
            <h3>{editing.character}&apos;s numbers</h3>
            <StatsEditor key={editing.slug} unit={editing} />
          </section>
        )}
      </div>

      <Helps team={team} />

      <section>
        <h3>All my teams</h3>
        {ranked ? (
          <ol className="ranking">
            {save.teams
              .filter((t) => t.slots.length > 0)
              .map((t) => ({ team: t, total: playTeam(t, byId, save, spStart).total }))
              .toSorted((a, b) => b.total - a.total)
              .map(({ team: t, total }, i, all) => (
                <li key={t.id}>
                  <button
                    type="button"
                    className="link"
                    onClick={() => {
                      dispatch({ type: 'switch-team', id: t.id });
                    }}
                  >
                    {t.name}
                  </button>
                  <Meter max={all[0]?.total ?? 1} value={total} label={`${t.name}, place ${i + 1}`} />
                  <span>{short(total)}</span>
                </li>
              ))}
          </ol>
        ) : (
          <button
            type="button"
            onClick={() => {
              setRanked(true);
            }}
          >
            Compare them in this fight
          </button>
        )}
      </section>
      <StatsNote units={team.slots.flatMap((s) => byId.get(s.unitId) ?? [])} />
      <p className="muted">
        An estimate of the average, against one main target that survives. Burst, positions, counters and knockback are
        not in it, and numbers between +0 and +5 are guessed where nobody lists them.
      </p>
    </div>
  );
}
