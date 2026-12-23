import { useState } from 'react';
import { useTeamdex } from '../context.ts';
import { gameDay } from '../days.ts';
import { Icon } from '../desk/icons.tsx';
import { chanceOf, drawsFor } from '../odds.ts';
import type { Save } from '../save.ts';
import { NumberField } from '../ui/NumberField.tsx';
import { Portrait } from '../ui/Picture.tsx';
import { matches } from '../units.ts';

const percent = (n: number) => `${n > 0.995 && n < 1 ? '99.5+' : (n * 100).toFixed(n < 0.1 ? 1 : 0)}%`;

function Odds() {
  const [rate, setRate] = useState(1.5);
  const [guarantee, setGuarantee] = useState(200);
  const [copies, setCopies] = useState(1);
  const [draws, setDraws] = useState(50);
  const p = rate / 100;
  return (
    <section>
      <h3>Odds</h3>
      <div className="numbers">
        <NumberField label="Rate of the one you want" unit="%" value={rate} max={100} onChange={setRate} />
        <NumberField
          label="Guaranteed after"
          unit="draws"
          value={guarantee}
          max={1000}
          onChange={(n) => {
            setGuarantee(Math.round(n));
          }}
        />
        <NumberField
          label="Copies you want"
          value={copies}
          min={1}
          max={6}
          onChange={(n) => {
            setCopies(Math.round(n));
          }}
        />
        <NumberField
          label="Draws you have"
          value={draws}
          max={5000}
          onChange={(n) => {
            setDraws(Math.round(n));
          }}
        />
      </div>
      <dl className="results">
        <div>
          <dt>With {draws} draws</dt>
          <dd>{percent(chanceOf(copies, draws, p, guarantee))}</dd>
        </div>
        {[0.5, 0.9].map((c) => (
          <div key={c}>
            <dt>{c * 100}% chance takes</dt>
            <dd>{drawsFor(c, copies, p, guarantee) ?? 'over 5000'}</dd>
          </div>
        ))}
        <div>
          <dt>At worst</dt>
          <dd>{guarantee > 0 ? guarantee * copies : 'no end'}</dd>
        </div>
      </dl>
      <p className="muted">
        Check the rate and the guarantee on the banner&apos;s own page. Both start as examples. 0 means no guarantee.
      </p>
    </section>
  );
}

/** Pull odds, and a log of real pulls. */
export function Pulls() {
  const { save, units, byId, dispatch } = useTeamdex();
  const [draws, setDraws] = useState(10);
  const [about, setAbout] = useState('');
  const [got, setGot] = useState<readonly string[]>([]);
  const [text, setText] = useState('');
  const [raise, setRaise] = useState(true);
  const found = text.trim() === '' ? [] : units.filter((u) => u.stars === 5 && matches(text, u.name)).slice(0, 6);
  const total = save.pulls.reduce((sum, p) => sum + p.draws, 0);
  const hits = save.pulls.reduce((sum, p) => sum + p.got.length, 0);

  const log = () => {
    const pull: Save['pulls'][number] = {
      id: crypto.randomUUID(),
      on: gameDay(Date.now(), save.desk.resetHour),
      draws,
      got: [...got],
      about: about.trim(),
    };
    const pulls = [pull, ...save.pulls].slice(0, 1000);
    // A first copy is +0, every other one raises it, up to +5.
    const owned = { ...save.owned };
    for (const id of got) owned[id] = Math.min(5, (owned[id] ?? -1) + 1);
    const isRaising = raise && got.length > 0;
    dispatch({
      type: 'set',
      part: isRaising ? { pulls, owned } : { pulls },
      say: isRaising
        ? `Logged. ${got.map((id) => `${byId.get(id)?.name ?? ''} is +${owned[id] ?? 0}`).join(', ')}.`
        : 'Logged.',
    });
    setGot([]);
    setAbout('');
  };

  return (
    <div className="app">
      <Odds />
      <section>
        <h3>My pulls</h3>
        <div className="numbers">
          <NumberField
            label="Draws"
            value={draws}
            min={1}
            max={2000}
            onChange={(n) => {
              setDraws(Math.round(n));
            }}
          />
          <label className="number wide">
            <span>Banner or note</span>
            <input
              maxLength={200}
              value={about}
              onChange={(e) => {
                setAbout(e.target.value);
              }}
            />
          </label>
          <label className="number wide">
            <span>5-star costumes you got</span>
            <input
              type="search"
              placeholder="Type a name"
              value={text}
              onChange={(e) => {
                setText(e.target.value);
              }}
            />
          </label>
        </div>
        {found.length > 0 && (
          <div className="row">
            {found.map((u) => (
              <button
                key={u.id}
                type="button"
                className="with-picture"
                onClick={() => {
                  setGot([...got, u.id]);
                  setText('');
                }}
              >
                <Portrait unit={u} className="tiny" /> {u.name}
              </button>
            ))}
          </div>
        )}
        {got.length > 0 && (
          <div className="row">
            {got.map((id, i) => (
              <button
                key={i}
                type="button"
                title="Take it out again"
                onClick={() => {
                  setGot(got.filter((_, k) => k !== i));
                }}
              >
                {byId.get(id)?.name} <Icon sign="close" />
              </button>
            ))}
          </div>
        )}
        <div className="row">
          <button type="button" className="main" onClick={log}>
            Log it
          </button>
          {got.length > 0 && (
            <label className="check">
              <input
                type="checkbox"
                checked={raise}
                onChange={() => {
                  setRaise(!raise);
                }}
              />
              Raise them on my list too
            </label>
          )}
        </div>
        {save.pulls.length > 0 && (
          <>
            <p>
              {total} draws, {hits} {hits === 1 ? 'five-star' : 'five-stars'}
              {hits > 0 && `, one every ${Math.round(total / hits)}`}.
            </p>
            <ul className="list-rows">
              {save.pulls.slice(0, 100).map((p) => (
                <li key={p.id}>
                  <span>
                    {p.on}
                    <small>{p.about === '' ? `${p.draws} draws` : `${p.draws} draws, ${p.about}`}</small>
                  </span>
                  <span className="chips">
                    {p.got.map((id, i) => {
                      const unit = byId.get(id);
                      return unit && <Portrait key={i} unit={unit} className="tiny" />;
                    })}
                  </span>
                  <button
                    type="button"
                    className="quiet"
                    aria-label={`Remove the pull of ${p.on}`}
                    title="Remove"
                    onClick={() => {
                      dispatch({
                        type: 'set',
                        part: { pulls: save.pulls.filter((x) => x.id !== p.id) },
                        say: `The pull of ${p.on} is gone.`,
                      });
                    }}
                  >
                    <Icon sign="close" />
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>
    </div>
  );
}
