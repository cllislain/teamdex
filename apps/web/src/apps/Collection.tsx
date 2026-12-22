import { ELEMENTS, lineups, type Element } from '@teamdex/game-brown-dust-2';
import type { ReactNode } from 'react';
import { useTeamdex } from '../context.ts';
import { Link } from '../router.tsx';
import { Meter } from '../ui/Meter.tsx';
import { ElementIcon, Portrait } from '../ui/Picture.tsx';
import { spAt, type Unit } from '../units.ts';

function Bar({ name, have, all }: { name: ReactNode; have: number; all: number }) {
  return (
    <li>
      <span>{name}</span>
      <Meter max={Math.max(1, all)} value={have} />
      <span>
        {have} of {all}
      </span>
    </li>
  );
}

function Row({ unit, text }: { unit: Unit; text: string }) {
  return (
    <li>
      <Link to={`/characters/${unit.slug}?costume=${unit.id}`} className="with-picture">
        <Portrait unit={unit} className="small" lazy />
        <span>
          {unit.character}
          <small>{unit.costume}</small>
        </span>
      </Link>
      <span>{text}</span>
    </li>
  );
}

/** What the owner has, and what would get him furthest next. */
export function Collection() {
  const { units, byId, save, characters } = useTeamdex();
  const { owned } = save;
  const mine = units.filter((u) => u.id in owned);
  const count = (keep: (u: Unit) => boolean) => ({ have: mine.filter(keep).length, all: units.filter(keep).length });

  const cheaper = mine
    .flatMap((unit) => {
      const level = owned[unit.id] ?? 0;
      const now = spAt(unit, level, false);
      if (now === null) return [];
      for (let next = level + 1; next <= 5; next++) {
        const cost = spAt(unit, next, false);
        if (cost !== null && cost < now) return [{ unit, next, copies: next - level, now, cost }];
      }
      return [];
    })
    .toSorted((a, b) => a.copies - b.copies);

  const uses = new Map<string, number>();
  let ready = 0;
  for (const { members } of lineups) {
    const missing = members.filter((m) => !(m.unitId in owned));
    if (missing.length === 0) ready++;
    for (const m of missing) uses.set(m.unitId, (uses.get(m.unitId) ?? 0) + 1);
  }
  const wanted = [...uses]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .flatMap(([id, n]) => {
      const unit = byId.get(id);
      return unit ? [{ unit, n }] : [];
    });

  return (
    <div className="app">
      <dl className="results">
        <div>
          <dt>Costumes</dt>
          <dd>
            {mine.length}
            <small> of {units.length}</small>
          </dd>
        </div>
        <div>
          <dt>Characters</dt>
          <dd>
            {new Set(mine.map((u) => u.slug)).size}
            <small> of {characters.length}</small>
          </dd>
        </div>
        <div>
          <dt>At +5</dt>
          <dd>{mine.filter((u) => owned[u.id] === 5).length}</dd>
        </div>
        <div>
          <dt>Meta teams ready</dt>
          <dd>
            {ready}
            <small> of {lineups.length}</small>
          </dd>
        </div>
      </dl>
      <div className="two">
        <section>
          <h3>By element</h3>
          <ul className="bars">
            {(Object.keys(ELEMENTS) as Element[]).map((e) => (
              <Bar
                key={e}
                name={
                  <>
                    <ElementIcon element={e} /> {ELEMENTS[e].name}
                  </>
                }
                {...count((u) => u.attributes?.element === e)}
              />
            ))}
          </ul>
        </section>
        <section>
          <h3>By stars and damage</h3>
          <ul className="bars">
            {[5, 4, 3].map((stars) => (
              <Bar key={stars} name={`${stars} stars`} {...count((u) => u.stars === stars)} />
            ))}
            <Bar name="Physical" {...count((u) => u.attributes?.damage === 'physical')} />
            <Bar name="Magic" {...count((u) => u.attributes?.damage === 'magic')} />
          </ul>
        </section>
        <section>
          <h3>Copies that save SP</h3>
          {cheaper.length === 0 ? (
            <p className="muted">None. Everything you own is as cheap as levels make it.</p>
          ) : (
            <ul className="list-rows">
              {cheaper.slice(0, 10).map(({ unit, next, copies, now, cost }) => (
                <Row
                  key={unit.id}
                  unit={unit}
                  text={`+${next}: ${now} to ${cost} SP, ${copies} ${copies === 1 ? 'copy' : 'copies'}`}
                />
              ))}
            </ul>
          )}
        </section>
        <section>
          <h3>Missing most in meta teams</h3>
          <ul className="list-rows">
            {wanted.map(({ unit, n }) => (
              <Row key={unit.id} unit={unit} text={`in ${n} ${n === 1 ? 'team' : 'teams'}`} />
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
