import { useMemo, useState } from 'react';
import { useTeamdex } from '../context.ts';
import { instructions, MAX_ANSWER, readOwned, together, type Found, type Owned, type Reading } from '../owned.ts';
import { Link, useQuery } from '../router.tsx';
import { AttributeFilters, Choice, ClearFilters, passes, SearchBox } from '../ui/Filters.tsx';
import { Level, MyLevel, MyPotentials } from '../ui/Level.tsx';
import { ElementIcon, Portrait } from '../ui/Picture.tsx';
import { makeSheet, PER_SHEET } from '../ui/sheets.ts';
import { matches } from '../units.ts';

const PAGES = [
  ['read', 'From screenshots'],
  ['list', 'My list'],
] as const;

/** What the owner can still change before anything is saved. */
function Review({ reading, onDone }: { reading: Reading; onDone: () => void }) {
  const { units, save, dispatch, open } = useTeamdex();
  const [picked, setPicked] = useState<ReadonlyMap<string, number | null>>(
    // A guess only counts once he says so.
    () =>
      new Map(reading.found.map((f) => [f.unit.id, f.sure ? (f.level ?? save.owned[f.unit.id] ?? 0) : null] as const)),
  );
  const [replace, setReplace] = useState(false);
  const guesses = reading.found.filter((f) => !f.sure);
  const sure = reading.found.filter((f) => f.sure);
  const chosen = Object.fromEntries([...picked].flatMap(([id, level]) => (level === null ? [] : [[id, level]])));
  const count = Object.keys(chosen).length;
  const had = Object.keys(save.owned).length;
  const isNew = (f: Found) => !Object.hasOwn(save.owned, f.unit.id);
  const hasChanged = (f: Found) => isNew(f) || (f.level !== null && f.level !== save.owned[f.unit.id]);
  const news = sure.filter(hasChanged);
  const same = sure.filter((f) => !hasChanged(f));
  const row = (f: Found) => (
    <li key={f.unit.id}>
      <Portrait unit={f.unit} className="small" lazy />
      <span className="who">
        <strong>{f.unit.costume}</strong>
        <small>
          {f.unit.character}
          {!f.sure && `. The file says "${f.said}"${f.level === null ? '' : `, +${f.level}`}`}
          {f.level === null && '. Level not readable'}
          {had > 0 && f.sure && (isNew(f) ? '. New' : hasChanged(f) ? `. Was +${save.owned[f.unit.id] ?? 0}` : '')}
        </small>
      </span>
      <Level
        unit={f.unit}
        level={picked.get(f.unit.id) ?? null}
        onPick={(level) => {
          setPicked(new Map([...picked, [f.unit.id, level]]));
        }}
      />
    </li>
  );
  return (
    <>
      <p role="status">
        <strong>{sure.length} read</strong>
        {guesses.length > 0 && `, ${guesses.length} to check`}
        {reading.unknown.length > 0 && `, ${reading.unknown.length} not recognised`}. Nothing is saved yet.
      </p>
      {guesses.length > 0 && (
        <section>
          <h3>Is this right?</h3>
          <p className="muted">The names did not match exactly. Pick a level for the ones that are right.</p>
          <ul className="reading">{guesses.map(row)}</ul>
        </section>
      )}
      {reading.unknown.length > 0 && (
        <section>
          <h3>Not recognised</h3>
          <p className="muted">Look these up in the game and add them under My list.</p>
          <ul className="lines">
            {reading.unknown.slice(0, 60).map((text) => (
              <li key={text}>{text}</li>
            ))}
          </ul>
        </section>
      )}
      {news.length > 0 && (
        <section>
          <h3>{had > 0 ? `New or changed, ${news.length}` : 'Read'}</h3>
          <ul className="reading">{news.map(row)}</ul>
        </section>
      )}
      {same.length > 0 && (
        <details>
          <summary>{same.length} are the same as before</summary>
          <ul className="reading">{same.map(row)}</ul>
        </details>
      )}
      <div className="save-bar">
        {had > 0 && (
          <label className="check">
            <input
              type="checkbox"
              checked={replace}
              onChange={() => {
                setReplace(!replace);
              }}
            />
            Forget the {had} I had before
          </label>
        )}
        <button type="button" onClick={onDone}>
          Cancel
        </button>
        <button
          type="button"
          className="main"
          disabled={count === 0}
          onClick={() => {
            const known = new Set(units.map((u) => u.id));
            const owned = Object.fromEntries(
              Object.entries(replace ? chosen : { ...save.owned, ...chosen }).filter(([id]) => known.has(id)),
            );
            dispatch({ type: 'set', part: { owned }, say: `Saved. You have ${Object.keys(owned).length} costumes.` });
            onDone();
            open('/mine?page=list');
          }}
        >
          Save {count} {count === 1 ? 'costume' : 'costumes'}
        </button>
      </div>
    </>
  );
}

function FromScreenshots() {
  const { units } = useTeamdex();
  const [answer, setAnswer] = useState('');
  const [reading, setReading] = useState<Reading | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState<number | null>(null);
  // New costumes the data does not know yet have no name an AI could use.
  const named = useMemo(() => units.filter((u) => !u.isNew), [units]);
  const text = useMemo(() => instructions(named), [named]);
  const sheets = Array.from({ length: Math.ceil(named.length / PER_SHEET) }, (_, i) =>
    named.slice(i * PER_SHEET, (i + 1) * PER_SHEET),
  );

  const read = (answers: readonly string[]) => {
    const readings = answers.map((a) => readOwned(a, units));
    const good = readings.flatMap((r) => r ?? []);
    if (good.length < answers.length || answers.length === 0) {
      setProblem(
        'There is no costume list in that. Ask the AI to answer with the JSON only, in the format from the instructions.',
      );
      return;
    }
    const all = together(good);
    if (all.found.length === 0 && all.unknown.length === 0) {
      setProblem('That list is empty. The AI found no costumes on the screenshots.');
      return;
    }
    setProblem(null);
    setReading(all);
  };
  const files = async (list: FileList | null) => {
    if (!list || list.length === 0) return;
    const texts = [...list].slice(0, 30).map((f) => (f.size > MAX_ANSWER ? Promise.resolve('') : f.text()));
    read(await Promise.all(texts));
  };
  const download = async (index: number) => {
    setBusy(index);
    const blob = await makeSheet(sheets[index] ?? []);
    setBusy(null);
    if (!blob) return;
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `costumes-${index + 1}.png`;
    link.click();
    URL.revokeObjectURL(link.href);
  };

  if (reading) {
    return (
      <Review
        reading={reading}
        onDone={() => {
          setReading(null);
          setAnswer('');
        }}
      />
    );
  }
  return (
    <ol className="steps">
      <li>
        <h3>Take screenshots in the game</h3>
        <p>
          Open a list where you can see your costumes with their upgrade, +0 to +5. If a list only shows characters,
          open each character and show their costumes.
        </p>
        <p className="muted">
          Scroll so every screenshot starts where the last one ended, and keep names and plus signs in the picture.
          Hearts are Rapport, not the upgrade.
        </p>
      </li>
      <li>
        <h3>Send them to an AI, with these instructions</h3>
        <p>
          Any AI chat that reads pictures works. The instructions hold every costume name and the format to answer in.
        </p>
        <div className="row">
          <button
            type="button"
            className="main"
            onClick={() => {
              void navigator.clipboard.writeText(text).then(() => {
                setCopied(true);
              });
            }}
          >
            {copied ? 'Copied' : 'Copy the instructions'}
          </button>
        </div>
        <details>
          <summary>Read them first</summary>
          <pre>{text}</pre>
        </details>
        <p>Do your screenshots show pictures without names? Then send these too. They show who is who.</p>
        <div className="row">
          {sheets.map((sheet, i) => (
            <button
              key={sheet[0]?.id}
              type="button"
              disabled={busy !== null}
              onClick={() => {
                void download(i);
              }}
            >
              {busy === i ? 'Making it' : `Picture sheet ${i + 1}`}
            </button>
          ))}
        </div>
      </li>
      <li>
        <h3>Bring the answer back</h3>
        <p>Paste it, or pick the file. Several files count as one list. You check everything before it is saved.</p>
        <textarea
          aria-label="The answer of the AI"
          placeholder="Paste the answer here"
          rows={5}
          value={answer}
          onChange={(e) => {
            setAnswer(e.target.value);
          }}
        />
        <div className="row">
          <button
            type="button"
            className="main"
            disabled={answer.trim() === ''}
            onClick={() => {
              read([answer]);
            }}
          >
            Read it
          </button>
          <label className="button">
            Pick files
            <input
              type="file"
              multiple
              accept="application/json,.json,.txt,.md"
              className="unseen"
              onChange={(e) => {
                void files(e.target.files).then(() => {
                  e.target.value = '';
                });
              }}
            />
          </label>
        </div>
        {problem !== null && (
          <p className="bad" role="alert">
            {problem}
          </p>
        )}
      </li>
    </ol>
  );
}

function MyList() {
  const { units, save, dispatch } = useTeamdex();
  const { query } = useQuery();
  const owned: Owned = save.owned;
  const which = query.get('show') ?? 'mine';
  const found = units.filter(
    (u) =>
      (which === 'all' || (which === 'mine') === u.mine) && passes(query, u) && matches(query.get('q') ?? '', u.name),
  );
  const having = found.filter((u) => u.mine);
  const opened = new Set(save.potentials);
  /** Everything that is on the screen now, so the filters choose whose. */
  const setAll = (isOpen: boolean) => () => {
    const these = new Set(having.map((u) => u.id));
    const others = save.potentials.filter((id) => !these.has(id));
    dispatch({
      type: 'set',
      part: { potentials: isOpen ? [...others, ...these] : others },
      say: `${having.length} costumes count ${isOpen ? 'with' : 'without'} open potentials.`,
    });
  };
  return (
    <>
      <div className="filters">
        <SearchBox label="Name or costume" />
        <Choice
          name="show"
          label="Show"
          usual="mine"
          options={[
            ['mine', 'Mine'],
            ['missing', 'Missing'],
            ['all', 'All'],
          ]}
        />
        <AttributeFilters />
      </div>
      <p className="count">
        You have {Object.keys(owned).length} of {units.length}. Showing {found.length}. <ClearFilters />
      </p>
      {having.length > 0 && (
        <div className="row">
          <span>
            Skill potentials: {having.filter((u) => opened.has(u.id)).length} of these {having.length} are open.
          </span>
          <button type="button" onClick={setAll(true)}>
            Open for all {having.length}
          </button>
          <button type="button" onClick={setAll(false)}>
            Closed for all
          </button>
        </div>
      )}
      <ul className="grid">
        {found.map((u) => (
          <li key={u.id} data-costume={u.id}>
            <Link to={`/characters/${u.slug}?costume=${u.id}`} className="tile">
              <span className="art" data-element={u.attributes?.element}>
                <Portrait unit={u} lazy />
                {u.attributes && <ElementIcon element={u.attributes.element} />}
              </span>
              <span className="tile-name">{u.costume}</span>
              <span className="tile-info">
                <span>{u.character}</span>
              </span>
            </Link>
            <span className="my-row">
              <MyLevel unit={u} />
              {u.mine && <MyPotentials unit={u} short />}
            </span>
          </li>
        ))}
      </ul>
      {found.length === 0 && <p>No costume here.</p>}
    </>
  );
}

/** What the owner has. The fast way in is an AI that reads his screenshots. */
export function Mine() {
  const { query } = useQuery();
  return (
    <div className="app mine-app">
      <Choice name="page" label="Page" usual="read" options={PAGES} />
      {query.get('page') === 'list' ? <MyList /> : <FromScreenshots />}
    </div>
  );
}
