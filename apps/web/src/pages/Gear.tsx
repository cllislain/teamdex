import { GEAR_SLOTS, REFINE_RANKS, SUBS_PER_PIECE } from '@teamdex/game-brown-dust-2';
import { Link, useAddress } from '../router.tsx';
import type { GearPiece, Save } from '../save.ts';
import { AttributeFilters, ClearFilters, passes, SearchBox } from '../ui/Filters.tsx';
import { Picture, Portrait } from '../ui/Picture.tsx';
import { matches, type Character } from '../units.ts';

interface Props {
  readonly characters: readonly Character[];
  readonly gear: Save['gear'];
}

function Piece({ piece }: { piece: GearPiece | null | undefined }) {
  if (!piece) return <span className="muted">None</span>;
  const subs = piece.subs.flatMap((sub) => (sub ? [`${sub.stat} ${sub.rank}`] : []));
  return (
    <>
      {piece.grade} +{piece.level}
      {piece.main !== null && `, ${piece.main}`}
      {subs.length > 0 && <small>{subs.join(', ')}</small>}
    </>
  );
}

function MyGear({ characters, gear }: Props) {
  const dressed = characters.filter((c) => c.slug in gear);
  if (dressed.length === 0) {
    return <p className="muted">Nothing yet. Open a character and fill in what they wear.</p>;
  }
  return (
    <div className="scroll-x">
      <table>
        <thead>
          <tr>
            <th scope="col">Character</th>
            {GEAR_SLOTS.map((s) => (
              <th key={s.id} scope="col">
                {s.name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {dressed.map((c) => (
            <tr key={c.slug}>
              <th scope="row">
                <Link to={`/characters/${c.slug}`} className="with-picture">
                  {c.costumes[0] && <Portrait unit={c.costumes[0]} className="small" />}
                  {c.name}
                </Link>
              </th>
              {GEAR_SLOTS.map((s, i) => (
                <td key={s.id}>
                  <Piece piece={gear[c.slug]?.[i]} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Gear({ characters, gear }: Props) {
  const { query } = useAddress();
  const shown = characters.filter((c) => passes(query, c) && matches(query.get('q') ?? '', c.name));
  return (
    <main>
      <h1>Gear</h1>
      <section aria-labelledby="mine">
        <h2 id="mine">My gear</h2>
        <MyGear characters={characters} gear={gear} />
      </section>

      <section aria-labelledby="exclusive">
        <h2 id="exclusive">Exclusive gear</h2>
        <div className="filters">
          <SearchBox query={query} label="Character" />
          <AttributeFilters query={query} />
        </div>
        <p className="count">
          {shown.length} {shown.length === 1 ? 'character' : 'characters'} <ClearFilters query={query} />
        </p>
        <ul className="grid">
          {shown.map((c) => (
            <li key={c.slug}>
              <Link to={`/characters/${c.slug}`} className="tile">
                <span className="art">
                  {c.gearPicture === null ? (
                    <span className="picture none">No picture yet</span>
                  ) : (
                    <Picture src={c.gearPicture} name={c.name} lazy />
                  )}
                </span>
                <span className="tile-name">{c.name}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="slots">
        <h2 id="slots">Slots and usual main stats</h2>
        <div className="scroll-x">
          <table className="narrow">
            <thead>
              <tr>
                <th scope="col">Slot</th>
                <th scope="col">Physical</th>
                <th scope="col">Magic</th>
              </tr>
            </thead>
            <tbody>
              {GEAR_SLOTS.map((s) => (
                <tr key={s.id}>
                  <th scope="row">{s.name}</th>
                  <td>{s.usual.physical}</td>
                  <td>{s.usual.magic}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="muted">
          On crafted UR gear. Each piece also has {SUBS_PER_PIECE} refined stats, ranked {REFINE_RANKS.join(', ')} from
          worst to best.
        </p>
      </section>
    </main>
  );
}
