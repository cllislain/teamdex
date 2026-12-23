import { useState } from 'react';
import { createPortal } from 'react-dom';
import { useTeamdex } from '../context.ts';
import { play } from '../desk/sound.ts';
import { useQuery } from '../router.tsx';
import { TIER_ROWS, type Save } from '../save.ts';
import { AttributeFilters, ClearFilters, MineFilter, passes, SearchBox } from '../ui/Filters.tsx';
import { Ghost } from '../ui/Ghost.tsx';
import { Portrait } from '../ui/Picture.tsx';
import { useDrag } from '../ui/useDrag.ts';
import { matches, type Unit } from '../units.ts';

type List = Save['tiers'][number];

/** The owner's own rankings. */
export function Tiers() {
  const { units, byId, save, dispatch } = useTeamdex();
  const { query, setQuery } = useQuery();
  const [carry, setCarry] = useState<string | null>(null);
  const list = save.tiers.find((t) => t.id === query.get('list')) ?? save.tiers[0];

  const write = (next: List, say?: string) => {
    const tiers = save.tiers.map((t) => (t.id === next.id ? next : t));
    dispatch({ type: 'set', part: { tiers }, ...(say !== undefined && { say }) });
  };
  /** Into a row, in front of whoever is at `before`, or out of the list. */
  const put = (unitId: string, row: number | null, before?: string) => {
    if (!list) return;
    play('place');
    setCarry(null);
    const rows = list.rows.map((r, i) => {
      const units = r.units.filter((u) => u !== unitId);
      const at = before === undefined ? -1 : units.indexOf(before);
      return { ...r, units: i === row ? units.toSpliced(at < 0 ? units.length : at, 0, unitId) : units };
    });
    write({ ...list, rows });
  };
  const drag = useDrag((unitId, tile) => {
    // Column 0 is the row itself; after that come the ones in it.
    put(unitId, tile ? tile.row : null, tile ? list?.rows[tile.row]?.units[tile.col - 1] : undefined);
  });
  const add = () => {
    const id = crypto.randomUUID();
    const fresh: List = {
      id,
      name: `Tier list ${save.tiers.length + 1}`,
      rows: TIER_ROWS.map((name) => ({ name, units: [] })),
    };
    dispatch({ type: 'set', part: { tiers: [...save.tiers, fresh] } });
    setQuery({ list: id });
  };
  if (!list) {
    return (
      <div className="app">
        <button type="button" className="main" onClick={add}>
          New tier list
        </button>
      </div>
    );
  }

  const ranked = new Set(list.rows.flatMap((r) => r.units));
  const pool = units.filter(
    (u) =>
      !ranked.has(u.id) && (!query.has('mine') || u.mine) && passes(query, u) && matches(query.get('q') ?? '', u.name),
  );
  const chip = (unit: Unit, tile?: string) => (
    <button
      key={unit.id}
      type="button"
      className="chip"
      data-element={unit.attributes?.element}
      data-costume={unit.id}
      data-tile={tile}
      title={unit.name}
      aria-label={unit.name}
      aria-pressed={carry === unit.id}
      onPointerDown={(e) => {
        drag.start(e, unit.id);
      }}
      onClick={() => {
        setCarry(carry === unit.id ? null : unit.id);
      }}
    >
      <Portrait unit={unit} lazy />
    </button>
  );
  const lifted = drag.dragging === null ? undefined : byId.get(drag.dragging);

  return (
    <div
      className={lifted ? 'app is-dragging' : 'app'}
      onKeyDown={(e) => {
        // With someone picked up, 1 is the top row, 2 the next, and 0 takes them out.
        if (carry === null || e.target instanceof HTMLInputElement || !/^[0-9]$/.test(e.key)) return;
        const row = Number(e.key) - 1;
        if (row < list.rows.length) put(carry, row < 0 ? null : row);
      }}
    >
      <div className="team-bar">
        <select
          aria-label="Tier list"
          value={list.id}
          onChange={(e) => {
            setQuery({ list: e.target.value });
          }}
        >
          {save.tiers.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>
        <input
          aria-label="Name of this list"
          maxLength={60}
          value={list.name}
          onChange={(e) => {
            if (e.target.value !== '') write({ ...list, name: e.target.value });
          }}
        />
        <button type="button" onClick={add}>
          New
        </button>
        <button
          type="button"
          title="Attackers only, as BD2 Guide ranked them"
          onClick={() => {
            const rows = list.rows.map((r) => ({
              ...r,
              units: units.filter((u) => u.skill?.tier === r.name).map((u) => u.id),
            }));
            write({ ...list, rows }, `${list.name} holds BD2 Guide's ranking now.`);
          }}
        >
          Fill in BD2 Guide&apos;s
        </button>
        <button
          type="button"
          onClick={() => {
            write({ ...list, rows: list.rows.map((r) => ({ ...r, units: [] })) }, `${list.name} is empty.`);
          }}
        >
          Empty
        </button>
        <button
          type="button"
          disabled={save.tiers.length === 1}
          onClick={() => {
            dispatch({
              type: 'set',
              part: { tiers: save.tiers.filter((t) => t.id !== list.id) },
              say: `${list.name} is gone.`,
            });
            setQuery({ list: null });
          }}
        >
          Delete
        </button>
      </div>
      <div className="tiers">
        {list.rows.map((row, i) => (
          <div key={i} className={`tier${drag.over?.row === i ? ' over' : ''}`} data-tile={`${i},0`} data-tier={i}>
            {carry === null ? (
              <input
                aria-label={`Name of row ${i + 1}`}
                maxLength={20}
                value={row.name}
                onChange={(e) => {
                  write({ ...list, rows: list.rows.map((r, k) => (k === i ? { ...r, name: e.target.value } : r)) });
                }}
              />
            ) : (
              <button
                type="button"
                className="tier-target"
                onClick={() => {
                  put(carry, i);
                }}
              >
                Put in {row.name}
              </button>
            )}
            <div className="chips">
              {row.units.flatMap((id, k) => {
                const unit = byId.get(id);
                return unit ? [chip(unit, `${i},${k + 1}`)] : [];
              })}
            </div>
          </div>
        ))}
      </div>
      <p className="muted">
        {carry === null
          ? 'Drag someone into a row, or click them and press 1 for the top row, 2 for the next.'
          : `${byId.get(carry)?.name ?? ''}: press 1 to ${list.rows.length}, or 0 to take them out.`}
      </p>
      <div className="filters">
        <SearchBox label="Name or costume" />
        <AttributeFilters />
        <MineFilter />
        <ClearFilters />
        {carry !== null && ranked.has(carry) && (
          <button
            type="button"
            onClick={() => {
              put(carry, null);
            }}
          >
            Take out of the list
          </button>
        )}
      </div>
      <div className="chips pool-chips">{pool.map((u) => chip(u))}</div>
      {pool.length === 0 && <p className="muted">Everyone here is ranked, or no one matches.</p>}
      {lifted && createPortal(<Ghost unit={lifted} from={drag.from} />, document.body)}
    </div>
  );
}
