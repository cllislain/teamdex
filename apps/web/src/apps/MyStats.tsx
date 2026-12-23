import { useMemo, useState } from 'react';
import { useTeamdex } from '../context.ts';
import { statsOf } from '../fighters.ts';
import {
  readStats,
  STAT_NAMES,
  statsInstructions,
  type FoundStats,
  type Stats,
  type StatsReading,
} from '../own-stats.ts';
import { Link } from '../router.tsx';
import { AskAI } from '../ui/AskAI.tsx';
import { Portrait } from '../ui/Picture.tsx';
import type { Character } from '../units.ts';

const KEYS = Object.keys(STAT_NAMES) as (keyof Stats)[];
const shown = (key: keyof Stats, n: number) => (key === 'attack' || key === 'hp' ? n.toLocaleString('en') : `${n}%`);

/** One character's numbers in a row, with what they were when that is something else. */
function Numbers({ of, stats, before }: { of: Character; stats: Partial<Stats>; before?: Stats | undefined }) {
  const attack = of.attributes?.damage === 'magic' ? 'M.ATK' : 'ATK';
  return (
    <dl className="stat-row">
      {KEYS.map((key) => {
        const n = stats[key];
        const was = before?.[key];
        return (
          <div key={key} className={n === undefined ? 'muted' : undefined}>
            <dt>{key === 'attack' ? attack : STAT_NAMES[key]}</dt>
            <dd>
              {n === undefined ? 'not read' : shown(key, n)}
              {n !== undefined && was !== undefined && was !== n && <small> was {shown(key, was)}</small>}
            </dd>
          </div>
        );
      })}
    </dl>
  );
}

const Face = ({ character }: { character: Character }) =>
  character.costumes[0] ? <Portrait unit={character.costumes[0]} className="small" lazy /> : null;

/** What the AI read, before anything is saved. */
function Review({ reading, onDone }: { reading: StatsReading; onDone: () => void }) {
  const { save, dispatch } = useTeamdex();
  // A guessed name only counts once he says so.
  const [picked, setPicked] = useState<ReadonlySet<string>>(
    () => new Set(reading.found.filter((f) => f.sure).map((f) => f.character.slug)),
  );
  const row = (f: FoundStats) => {
    const { slug, name } = f.character;
    return (
      <li key={slug}>
        <Face character={f.character} />
        <span className="who">
          <strong>{name}</strong>
          {!f.sure && <small>The file says &quot;{f.said}&quot;</small>}
          <Numbers of={f.character} stats={f.stats} before={save.stats[slug]} />
        </span>
        <label className="check">
          <input
            type="checkbox"
            aria-label={`Use ${name}`}
            checked={picked.has(slug)}
            onChange={() => {
              const next = new Set(picked);
              if (!next.delete(slug)) next.add(slug);
              setPicked(next);
            }}
          />
          Use
        </label>
      </li>
    );
  };
  const sure = reading.found.filter((f) => f.sure);
  const guesses = reading.found.filter((f) => !f.sure);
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
          <p className="muted">The names did not match exactly. Tick the ones that are right.</p>
          <ul className="reading wide">{guesses.map(row)}</ul>
        </section>
      )}
      {reading.unknown.length > 0 && (
        <section>
          <h3>Not recognised</h3>
          <ul className="lines">
            {reading.unknown.slice(0, 60).map((text) => (
              <li key={text}>{text}</li>
            ))}
          </ul>
        </section>
      )}
      {sure.length > 0 && (
        <section>
          <h3>Read</h3>
          <p className="muted">Look the numbers over: an AI misreads one now and then. What it could not read stays.</p>
          <ul className="reading wide">{sure.map(row)}</ul>
        </section>
      )}
      <div className="save-bar">
        <button type="button" onClick={onDone}>
          Cancel
        </button>
        <button
          type="button"
          className="main"
          disabled={picked.size === 0}
          onClick={() => {
            const stats = { ...save.stats };
            for (const { character, stats: read } of reading.found) {
              // Whatever was not read keeps his own number, or the example of the kind of character this is.
              const like = character.costumes.find((u) => u.skill?.attack) ?? character.costumes[0];
              if (picked.has(character.slug) && like) stats[character.slug] = { ...statsOf(save, like), ...read };
            }
            const who = `${picked.size} ${picked.size === 1 ? 'character' : 'characters'}`;
            dispatch({
              type: 'set',
              part: { stats },
              say: `Saved the numbers of ${who}. Battle and Damage use them now.`,
            });
            onDone();
          }}
        >
          Save {picked.size} {picked.size === 1 ? 'character' : 'characters'}
        </button>
      </div>
    </>
  );
}

/** The characters' own numbers. Battle, Damage and the team maker count with them. */
export function MyStats() {
  const { save, characters, byId } = useTeamdex();
  const [reading, setReading] = useState<StatsReading | null>(null);
  const text = useMemo(() => statsInstructions(characters.filter((c) => c.attributes !== null)), [characters]);
  const read = (answers: readonly string[]): string | null => {
    const all = answers.map((a) => readStats(a, characters));
    if (all.length === 0 || all.includes(null))
      return 'There are no characters in that. Ask the AI to answer with the JSON only, in the format from the instructions.';
    const found = new Map<string, FoundStats>();
    for (const f of all.flatMap((r) => r?.found ?? [])) {
      const before = found.get(f.character.slug);
      found.set(f.character.slug, { ...f, stats: { ...before?.stats, ...f.stats } });
    }
    const unknown = [...new Set(all.flatMap((r) => r?.unknown ?? []))];
    if (found.size === 0 && unknown.length === 0)
      return 'That list is empty. The AI found no characters on the screenshots.';
    setReading({ found: [...found.values()], unknown });
    return null;
  };
  if (reading) {
    return (
      <Review
        reading={reading}
        onDone={() => {
          setReading(null);
        }}
      />
    );
  }
  const has = characters.filter((c) => save.stats[c.slug]);
  // How often someone is on a team says how much their numbers matter.
  const times = new Map<string, number>();
  for (const s of save.teams.flatMap((t) => t.slots)) {
    const slug = byId.get(s.unitId)?.slug;
    if (slug !== undefined && !save.stats[slug]) times.set(slug, (times.get(slug) ?? 0) + 1);
  }
  const needed = characters
    .filter((c) => times.has(c.slug))
    .toSorted((a, b) => (times.get(b.slug) ?? 0) - (times.get(a.slug) ?? 0));
  return (
    <>
      {needed.length > 0 && (
        <section>
          <h3>Start with these {needed.length}</h3>
          <p>They are on your teams, and Battle still counts with example numbers for them.</p>
          <ul className="faces">
            {needed.map((c) => (
              <li key={c.slug}>
                <Link to={`/characters/${c.slug}`} title={c.name}>
                  <Face character={c} />
                  {c.name}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      <AskAI
        instructions={text}
        about="The instructions hold every name and the format to answer in."
        read={read}
        shots={
          <p>
            Open a character and show their full stats, with ATK or M.ATK, crit rate, crit damage and property damage in
            the picture. Take one for every character you use.
          </p>
        }
      />
      {has.length > 0 && (
        <section>
          <h3>Your numbers, {has.length}</h3>
          <ul className="reading wide">
            {has.map((c) => (
              <li key={c.slug}>
                <Face character={c} />
                <span className="who">
                  <Link to={`/damage?unit=${(c.costumes.find((u) => u.skill?.attack) ?? c.costumes[0])?.id ?? ''}`}>
                    <strong>{c.name}</strong>
                  </Link>
                  <Numbers of={c} stats={save.stats[c.slug] ?? {}} />
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
