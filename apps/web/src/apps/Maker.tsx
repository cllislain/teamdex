import { findMode } from '@teamdex/core';
import { brownDust2 as pack, ELEMENTS } from '@teamdex/game-brown-dust-2';
import { useDeferredValue, useEffect, useMemo, useState } from 'react';
import { useTeamdex } from '../context.ts';
import { playTeam } from '../fighters.ts';
import { Link, useQuery } from '../router.tsx';
import type { Save, SavedTeam } from '../save.ts';
import { short } from '../scene/short.ts';
import { runSlowly } from '../slowly.ts';
import { makeTeams, type Made, type Wish } from '../team-maker.ts';
import { turnOne } from '../team-rules.ts';
import { Buffs } from '../ui/Buffs.tsx';
import { Choice, MineFilter } from '../ui/Filters.tsx';
import { FoeEditor } from '../ui/FoeEditor.tsx';
import { LevelsNote, StatsNote } from '../ui/Level.tsx';
import { Meter } from '../ui/Meter.tsx';
import { PeoplePicker, type Person } from '../ui/PeoplePicker.tsx';
import { Portrait } from '../ui/Picture.tsx';
import { spOf, type Unit } from '../units.ts';

const START = pack.sharedResource?.start ?? 0;
const MOST_FIXED = 4;
const MOST_OUT = 8;

interface Order {
  readonly candidates: readonly Unit[];
  readonly byId: ReadonlyMap<string, Unit>;
  readonly save: Save;
  readonly wish: Wish;
}
/** What was found for an order, so a window that comes back does not have to look again. */
const known = new WeakMap<Order, readonly Made[]>();

/** Looks for teams while the page goes on. The ones of the last order stay until the new ones are there. */
function useTeamsFor(order: Order): { readonly made: readonly Made[]; readonly share: number } {
  const [found, setFound] = useState<readonly Made[]>([]);
  const [share, setShare] = useState(0);
  const now = known.get(order);
  useEffect(() => {
    if (known.has(order)) return;
    const stop = new AbortController();
    const { candidates, byId, save, wish } = order;
    // Somebody who is still typing or clicking has not made up his mind.
    const timer = setTimeout(() => {
      void runSlowly(makeTeams(candidates, byId, save, START, wish), setShare, stop.signal).then((made) => {
        if (!made) return;
        known.set(order, made);
        setFound(made);
        setShare(0);
      });
    }, 200);
    return () => {
      stop.abort();
      clearTimeout(timer);
    };
  }, [order]);
  return { made: now ?? found, share: now ? 1 : share };
}

const sameTeam = (a: SavedTeam, b: Made): boolean =>
  a.slots.length === b.slots.length && a.slots.every((s) => b.slots.some((x) => x.unitId === s.unitId));

interface MadeProps {
  readonly made: Made;
  /** His strongest team in the same fight, to compare with. */
  readonly best: { readonly name: string; readonly total: number } | undefined;
  readonly most: number;
  readonly modeId: string;
}
function MadeTeam({ made, best, most, modeId }: MadeProps) {
  const { save, byId, dispatch, open } = useTeamdex();
  const members = made.slots.flatMap((s) => byId.get(s.unitId) ?? []);
  const gives = [...new Set(members.flatMap((u) => u.skill?.gives ?? []))];
  const acting = members.filter((u) => !made.held.includes(u.id));
  const waits = members.filter((u) => made.held.includes(u.id));
  const sp = turnOne(pack, byId, { id: 'made', name: '', modeId, ...made }, (id) => {
    const unit = byId.get(id);
    return unit ? spOf(unit) : null;
  });
  const here = save.teams.find((t) => sameTeam(t, made));
  const more = best && best.total > 0 ? made.total / best.total - 1 : 0;
  return (
    <li className="made">
      <ol className="made-people">
        {members.map((u) => (
          <li key={u.id} data-costume={u.id}>
            <Link to={`/characters/${u.slug}?costume=${u.id}`} title={u.name}>
              <span className="art" data-element={u.attributes?.element}>
                <Portrait unit={u} lazy />
                <b className="turn">{acting.includes(u) ? acting.indexOf(u) + 1 : '–'}</b>
                {u.mine && <b className="level">+{u.level}</b>}
              </span>
              <span className="tile-name">{u.costume}</span>
              <small>
                {u.character}, {spOf(u) ?? '?'} SP
              </small>
            </Link>
          </li>
        ))}
      </ol>
      <div className="made-side">
        <p className="made-head">
          <strong>{short(made.total)}</strong>
          <Meter value={made.total} max={most} label={`${made.lead.name}'s team against the best one here`} />
          {here ? (
            <span className="muted">On your shelf as {here.name}</span>
          ) : (
            best && (
              <span className={more > 0 ? 'good' : 'muted'}>
                {Math.abs(more * 100).toFixed(0)}% {more > 0 ? 'more' : 'less'} than {best.name}
              </span>
            )
          )}
        </p>
        <div className="row">
          <Buffs ids={gives} />
          <span className="muted">
            {sp.spent} of {sp.start} SP on turn 1{sp.short > 0 && `, ${sp.short} short`}
            {waits.length > 0 && `. ${waits.map((u) => u.character).join(' and ')} waits until turn 3`}
          </span>
          <button
            type="button"
            className={here ? undefined : 'main'}
            onClick={() => {
              if (here) dispatch({ type: 'switch-team', id: here.id });
              else {
                const { slots, held, lead } = made;
                const name = lead.name;
                dispatch({ type: 'new-team', id: crypto.randomUUID(), name, slots, held, modeId });
                dispatch({ type: 'say', text: `${name} is on your shelf.`, go: { label: 'Fight', to: '/battle' } });
              }
              if (here) open('/teams');
            }}
          >
            {here ? 'Open team' : 'Put on my shelf'}
          </button>
        </div>
      </div>
    </li>
  );
}

/** Builds the strongest teams from the costumes the owner has. */
export function Maker() {
  const { save, units, byId, characters } = useTeamdex();
  const { query, setQuery } = useQuery();
  const { stats, fight } = save;
  const ids = (name: string) => query.get(name)?.split(',') ?? [];
  const fixed = ids('with').flatMap((id) => byId.get(id) ?? []);
  const out = ids('without').filter((slug) => characters.some((c) => c.slug === slug));
  const mode = findMode(pack, query.get('mode') ?? 'standard') ?? pack.modes[0];
  const damage = query.get('damage');
  const lead = byId.get(query.get('for') ?? '') ?? null;
  const safe = query.get('safe') !== 'no';
  const hasList = Object.keys(save.owned).length > 0;
  const onlyMine = hasList && query.get('mine') !== 'all';

  // The address says everything he asked for.
  const asked = useDeferredValue(query.toString());
  const order = useMemo((): Order => {
    const candidates = units.filter(
      (u) => u.skill !== null && (!onlyMine || u.mine || fixed.includes(u)) && !out.includes(u.slug),
    );
    const wish: Wish = {
      modeId: mode?.id ?? 'standard',
      size: mode?.teamSize ?? 5,
      field: mode?.battlefield ?? { rows: 3, cols: 4 },
      lead,
      fixed,
      damage: damage === 'physical' || damage === 'magic' ? damage : null,
      safe,
    };
    return { candidates, byId, save, wish };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `asked` covers the wishes, and only these parts of the save count
  }, [asked, units, byId, stats, fight]);
  const { made, share } = useTeamsFor(order);

  const { teams } = save;
  const best = teams
    // The board makes no difference to the estimate, the number of people does.
    .filter((t) => t.slots.length > 0 && t.slots.length <= order.wish.size)
    .map((t) => ({ name: t.name, total: playTeam(t, byId, save, START).total }))
    .toSorted((a, b) => b.total - a.total)[0];
  const attackers = units
    .filter((u) => u.skill?.attack !== undefined && (!onlyMine || u.mine))
    .toSorted((a, b) => a.name.localeCompare(b.name));
  const costumes = (onlyMine ? units.filter((u) => u.mine) : units)
    .filter((u) => u.skill !== null && !fixed.some((f) => f.character === u.character))
    .concat(fixed)
    .map((u): Person => ({ id: u.id, name: u.name, face: u }));
  const everyone = characters.flatMap((c): Person[] =>
    c.costumes[0] ? [{ id: c.slug, name: c.name, face: c.costumes[0] }] : [],
  );
  const shown = made.flatMap((m) => m.slots.flatMap((s) => byId.get(s.unitId) ?? []));
  const isBusy = share < 1;

  return (
    <div className="app maker">
      <div className="numbers">
        <label className="number wide">
          <span>The team works for</span>
          <select
            value={lead?.id ?? ''}
            onChange={(e) => {
              setQuery({ for: e.target.value });
            }}
          >
            <option value="">Whoever deals the most</option>
            {attackers.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name}
                {u.mine ? `, +${u.level}` : ''}
              </option>
            ))}
          </select>
        </label>
        <label className="number wide">
          <span>Content</span>
          <select
            value={mode?.id}
            onChange={(e) => {
              setQuery({ mode: e.target.value === 'standard' ? null : e.target.value });
            }}
          >
            {pack.modes.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}, {m.teamSize} people
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="row">
        {!lead && (
          <Choice
            name="damage"
            label="Damage type"
            usual="any"
            options={[
              ['any', 'Any'],
              ['physical', 'Physical'],
              ['magic', 'Magic'],
            ]}
          />
        )}
        <MineFilter usual />
        <label className="check">
          <input
            type="checkbox"
            checked={safe}
            onChange={() => {
              setQuery({ safe: safe ? 'no' : null });
            }}
          />
          With someone who heals or guards
        </label>
      </div>
      <details className="more">
        <summary>
          More wishes, and the enemy
          {(fixed.length > 0 || out.length > 0) && `, ${fixed.length + out.length} picked`}
        </summary>
        <div className="pickers">
          <PeoplePicker
            label="Has to be on it"
            people={costumes}
            picked={fixed.map((u) => u.id)}
            most={MOST_FIXED}
            onChange={(next) => {
              setQuery({ with: next.join(',') });
            }}
          />
          <PeoplePicker
            label="Leave out"
            people={everyone}
            picked={out}
            most={MOST_OUT}
            onChange={(next) => {
              setQuery({ without: next.join(',') });
            }}
          />
        </div>
        <FoeEditor battle />
      </details>

      <div className="maker-status">
        <p role="status">
          {isBusy
            ? 'Trying teams'
            : made.length > 0
              ? `Damage by turn ${fight.lastTurn}, against ${fight.element ? ELEMENTS[fight.element].name.toLowerCase() : 'a neutral enemy'}`
              : 'No team fits these wishes. Try fewer of them.'}
        </p>
        {isBusy && <Meter value={share} max={1} />}
      </div>
      <ol className="made-list" data-busy={isBusy} aria-busy={isBusy}>
        {made.map((m) => (
          <MadeTeam
            key={m.slots.map((s) => s.unitId).join()}
            made={m}
            best={best}
            most={made[0]?.total ?? 1}
            modeId={order.wish.modeId}
          />
        ))}
      </ol>
      <LevelsNote units={fixed} />
      <StatsNote units={shown} />
      <p className="muted">
        It tries thousands of teams in the same estimate Battle uses, so burst, positions and who survives are not in
        it. Skills nobody wrote down are left out.
      </p>
    </div>
  );
}
