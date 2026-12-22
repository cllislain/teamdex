import { useState } from 'react';
import { createPortal } from 'react-dom';
import { useTeamdex } from '../context.ts';
import { play } from '../desk/sound.ts';
import { useQuery } from '../router.tsx';
import { TIER_ROWS, type Save } from '../save.ts';
import { AttributeFilters, Choice, ClearFilters, passes, SearchBox } from '../ui/Filters.tsx';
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

  const write = (next: List) => {
    dispatch({ type: 'set', part: { tiers: save.tiers.map((t) => (t.id === next.id ? next : t)) } });
  };
  const put = (unitId: string, row: number | null) => {
    if (!list) return;
    play('place');
    setCarry(null);
    const rows = list.rows.map((r, i) => {
      const units = r.units.filter((u) => u !== unitId);
      return { ...r, units: i === row ? [...units, unitId] : units };
    });
    write({ ...list, rows });
  };
  const drag = useDrag((unitId, tile) => {
    put(unitId, tile ? tile.row : null);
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
  const have = query.get('have') ?? 'yes';
  const pool = units.filter(
    (u) =>
      !ranked.has(u.id) &&
      (have === 'all' || u.id in save.owned) &&
      passes(query, u) &&
      matches(query.get('q') ?? '', u.name),
  );
  const chip = (unit: Unit) => (
    <button
      key={unit.id}
      type="button"
      className="chip"
      data-element={unit.attributes?.element}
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
    <div className={lifted ? 'app is-dragging' : 'app'}>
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
            write({ ...list, rows });
          }}
        >
          Fill in BD2 Guide&apos;s
        </button>
        <button
          type="button"
          onClick={() => {
            write({ ...list, rows: list.rows.map((r) => ({ ...r, units: [] })) });
          }}
        >
          Empty
        </button>
        <button
          type="button"
          disabled={save.tiers.length === 1}
          onClick={() => {
            dispatch({ type: 'set', part: { tiers: save.tiers.filter((t) => t.id !== list.id) } });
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
              {row.units.flatMap((id) => {
                const unit = byId.get(id);
                return unit ? [chip(unit)] : [];
              })}
            </div>
          </div>
        ))}
      </div>
      <div className="filters">
        <SearchBox label="Name or costume" />
        <Choice
          name="have"
          label="Which costumes"
          usual="yes"
          options={[
            ['yes', 'Owned'],
            ['all', 'All'],
          ]}
        />
        <AttributeFilters />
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
      <div className="chips pool-chips">{pool.map(chip)}</div>
      {pool.length === 0 && <p className="muted">Everyone here is ranked. Try All, or clear the filters.</p>}
      {lifted && createPortal(<Ghost unit={lifted} from={drag.from} />, document.body)}
    </div>
  );
}
