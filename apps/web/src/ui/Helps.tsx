import { brownDust2 as pack } from '@teamdex/game-brown-dust-2';
import { useMemo, useState } from 'react';
import { bestOrder } from '../best-order.ts';
import { useTeamdex } from '../context.ts';
import { playTeam } from '../fighters.ts';
import { pulls, raises, type Pull } from '../helps.ts';
import { Link } from '../router.tsx';
import type { SavedTeam } from '../save.ts';
import { spOf, type Unit } from '../units.ts';
import { BestOrder } from './BestOrder.tsx';
import { Meter } from './Meter.tsx';
import { Portrait } from './Picture.tsx';

const START = pack.sharedResource?.start ?? 0;
/** Less than this is not worth the material. */
const LEAST = 0.005;
const percent = (gain: number) => `+${(gain * 100).toFixed(gain < 0.095 ? 1 : 0)}%`;

function Row({ unit, what, gain, most }: { unit: Unit; what: string; gain: number; most: number }) {
  return (
    <li data-costume={unit.id}>
      <Link to={`/characters/${unit.slug}?costume=${unit.id}`} className="with-picture">
        <Portrait unit={unit} className="tiny" />
        <span>
          {unit.name}
          <small>{what}</small>
        </span>
      </Link>
      <Meter value={gain} max={most} />
      <span>{percent(gain)}</span>
    </li>
  );
}

/** Often the whole point: a cheaper skill lets one more person act. */
function saves(unit: Unit): string {
  const less = (spOf(unit) ?? 0) - (spOf({ ...unit, open: true }) ?? 0);
  return less > 0 ? `, ${less} SP less` : '';
}

/** Who to raise next, and which costume the team would gain the most from. */
export function Helps({ team }: { team: SavedTeam }) {
  const { save, byId } = useTeamdex();
  const up = useMemo(() => raises(team, byId, save, START), [team, byId, save]);
  const order = useMemo(() => {
    const now = playTeam(team, byId, save, START).total;
    return now > 0 ? bestOrder(team, byId, save, START).total / now - 1 : 0;
  }, [team, byId, save]);
  const [asked, setAsked] = useState<{ readonly for: typeof up; readonly pulls: readonly Pull[] } | null>(null);
  const [isBusy, setBusy] = useState(false);
  // An answer about another team, level or enemy says nothing about this one.
  const worth = asked?.for === up ? asked.pulls : null;
  const useful = up.filter((r) => r.gain >= LEAST);
  const [first] = useful;
  const nothing = [...new Set(up.filter((r) => r.gain < LEAST).map((r) => r.unit.character))].filter(
    (name) => !useful.some((r) => r.unit.character === name),
  );
  const isFull = save.desk.levels === 'full';
  return (
    <section>
      <h3>What would help most</h3>
      {isFull && <p className="muted">Everyone counts at +5 now. Pick My levels above to see who to raise.</p>}
      {order > 0.02 && (
        <div className="row">
          <p>
            Another action order comes first: it adds <strong>{percent(order).slice(1)}</strong> and costs nothing.
          </p>
          <BestOrder team={team} />
        </div>
      )}
      {first && (
        <ol className="ranking helps">
          {useful.map((r) => (
            <Row
              key={`${r.unit.id} ${r.what}`}
              unit={r.unit}
              what={
                r.what === 'level' ? `+${r.unit.level} to +${r.unit.level + 1}` : `Open the potentials${saves(r.unit)}`
              }
              gain={r.gain}
              most={first.gain}
            />
          ))}
        </ol>
      )}
      {!isFull && nothing.length > 0 && (
        <p className="muted">One more upgrade for {nothing.join(', ')} adds next to nothing.</p>
      )}
      {up.some((r) => r.what === 'potentials') && save.potentials.length === 0 && (
        <p className="muted">
          No costume of yours is marked as having its potentials open. If some do, right-click them and say so, or this
          tells you to open what is open already.
        </p>
      )}
      <div className="row">
        <button
          type="button"
          disabled={isBusy || worth !== null}
          onClick={() => {
            setBusy(true);
            // After the button has said so: this takes a moment.
            setTimeout(() => {
              setAsked({ for: up, pulls: pulls(team, byId, save, START) });
              setBusy(false);
            }, 30);
          }}
        >
          {isBusy ? 'Trying them all' : 'Which costume is worth pulling?'}
        </button>
      </div>
      {worth && (
        <>
          {worth[0] ? (
            <ol className="ranking helps">
              {worth.map((p) => (
                <Row
                  key={p.unit.id}
                  unit={p.unit}
                  what={`New at +0, in place of ${p.out.character}`}
                  gain={p.gain}
                  most={worth[0]?.gain ?? 1}
                />
              ))}
            </ol>
          ) : (
            <p>None of the costumes you miss makes this team stronger at +0.</p>
          )}
        </>
      )}
    </section>
  );
}
