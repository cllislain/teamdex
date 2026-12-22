import {
  fight as playFight,
  hasAdvantage,
  hitDamage,
  multipliers,
  valueAt,
  type HitParts,
} from '@teamdex/game-brown-dust-2';
import { useState } from 'react';
import { useTeamdex } from '../context.ts';
import { statsOf } from '../fighters.ts';
import { useQuery } from '../router.tsx';
import { currentTeam } from '../state.ts';
import { FoeEditor } from '../ui/FoeEditor.tsx';
import { NumberField } from '../ui/NumberField.tsx';
import { Meter } from '../ui/Meter.tsx';
import { Portrait } from '../ui/Picture.tsx';
import { StatsEditor } from '../ui/StatsEditor.tsx';
import type { Unit } from '../units.ts';

const BUFFS = {
  raise: 'ATK or M.ATK up',
  critRate: 'Crit rate up',
  critDamage: 'Crit damage up',
  damage: 'Damage up',
  weak: 'Vulnerability',
  property: 'Property damage up',
  shred: 'DEF or M.RES down',
} as const;
type Buffs = Record<keyof typeof BUFFS, number>;
const NONE: Buffs = { raise: 0, critRate: 0, critDamage: 0, damage: 0, weak: 0, property: 0, shred: 0 };

const show = (n: number) => Math.round(n).toLocaleString('en');

/** The buffs a unit gets from the team mates who act before it on turn 1. */
function buffsFrom(unit: Unit, before: readonly Unit[], owned: Readonly<Record<string, number>>): Buffs {
  const magic = unit.attributes?.damage === 'magic';
  const sum = { ...NONE };
  for (const mate of before) {
    const level = owned[mate.id] ?? 0;
    for (const b of mate.skill?.buffs ?? []) {
      if (b.who === 'self') continue;
      const value = valueAt(b.main ?? b.value, level);
      if (b.stat === (magic ? 'matk' : 'atk')) sum.raise += value;
      else if (b.stat === 'crit-rate') sum.critRate += value;
      else if (b.stat === 'crit-dmg') sum.critDamage += value;
      else if (b.stat === 'property') sum.property += value;
      else if (b.stat === (magic ? 'mres' : 'def')) sum.shred += value;
      else if (b.stat === 'damage') {
        if (b.who !== 'next' || mate === before.at(-1)) sum.damage += value;
      } else if (b.stat === 'vulnerable') {
        const counts =
          b.only === undefined || b.only === unit.attributes?.damage || b.only === unit.attributes?.element;
        if (counts) sum.weak += value;
      }
    }
  }
  return sum;
}

/** One skill, taken apart. */
export function DamageApp() {
  const { units, byId, save } = useTeamdex();
  const { query, setQuery } = useQuery();
  const team = currentTeam(save);
  const attackers = units.filter((u) => u.skill?.attack && u.attributes);
  const last = team.slots.findLast((s) => byId.get(s.unitId)?.skill?.attack)?.unitId;
  const unit = attackers.find((u) => u.id === (query.get('unit') ?? last)) ?? attackers[0];
  const [buffs, setBuffs] = useState<Buffs>(NONE);
  const [chains, setChains] = useState(0);
  if (!unit?.skill?.attack || !unit.attributes) return null;
  const { attack, dots = [] } = unit.skill;
  const level = save.owned[unit.id] ?? 5;
  const stats = statsOf(save, unit);
  const { fight } = save;
  const hits = valueAt(attack.hits, level);
  const percent = valueAt(attack.main ?? attack.percent, level);
  const better = hasAdvantage(unit.attributes.element, fight.element);
  const partsWith = (b: Buffs, chain: number): HitParts => ({
    base: attack.of === 'hp' ? stats.hp : stats.attack,
    percent,
    raise: attack.of === 'hp' ? 0 : b.raise,
    critRate: stats.critRate + b.critRate,
    critDamage: stats.critDamage + b.critDamage,
    chains: chain,
    more: b.damage + b.weak,
    property: better ? stats.property + b.property : null,
    armor: (unit.attributes?.damage === 'magic' ? fight.mres : fight.def) - b.shred,
    kind: attack.kind,
  });
  const skillWith = (b: Buffs, kind: 'plain' | 'crit' | 'average') =>
    Array.from({ length: hits }, (_, i) => hitDamage(partsWith(b, chains + i + 1))[kind]).reduce((x, y) => x + y, 0);
  const average = skillWith(buffs, 'average');
  const parts = multipliers(partsWith(buffs, chains + 1));
  const factors = [
    ['Buffed ATK', parts.raise],
    ['Crits, on average', parts.average],
    ['Chains, first hit', parts.chains],
    ['Damage up and vulnerability', parts.more],
    ['Property', parts.property],
    ['DEF or M.RES', parts.armor],
  ] as const;
  const gains = (Object.keys(BUFFS) as (keyof Buffs)[])
    .map((key) => ({
      key,
      gain: average > 0 ? skillWith({ ...buffs, [key]: buffs[key] + 50 }, 'average') / average - 1 : 0,
    }))
    .toSorted((a, b) => b.gain - a.gain);
  const at = team.slots.findIndex((s) => s.unitId === unit.id);
  const before = team.slots
    .slice(0, Math.max(0, at))
    .flatMap((s) => (team.held.includes(s.unitId) ? [] : (byId.get(s.unitId) ?? [])));
  // One quiet turn of the battle gives the damage over time, buffs left out.
  const alone = playFight(
    [{ id: unit.id, ...unit.attributes, skill: unit.skill, level, sp: 0, cooldown: 99, stats, held: false }],
    fight,
    { lastTurn: 1, spStart: 20, spMax: 20, spPerTurn: 0, spPerBasic: 0 },
  );
  const tick = (alone.turns[0]?.ticks[0]?.damage ?? 0) / 2;

  return (
    <div className="app damage">
      <div className="damage-head">
        <span className="art" data-element={unit.attributes.element}>
          <Portrait unit={unit} />
        </span>
        <div>
          <label>
            <span className="unseen">Costume</span>
            <select
              value={unit.id}
              onChange={(e) => {
                setQuery({ unit: e.target.value });
              }}
            >
              {attackers.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.character}, {u.costume}
                </option>
              ))}
            </select>
          </label>
          <p>
            {hits} {hits === 1 ? 'hit' : 'hits'} of {percent}%{attack.main !== undefined && ' on the main target'} at +
            {level}
            {save.owned[unit.id] === undefined && ' (not owned)'}
          </p>
        </div>
        <dl className="results">
          <div>
            <dt>On average</dt>
            <dd>{show(average)}</dd>
          </div>
          <div>
            <dt>All crits</dt>
            <dd>{show(skillWith(buffs, 'crit'))}</dd>
          </div>
          <div>
            <dt>No crits</dt>
            <dd>{show(skillWith(buffs, 'plain'))}</dd>
          </div>
        </dl>
      </div>
      {dots.length > 0 && tick > 0 && (
        <p className="muted">
          Plus {dots[0]?.name}: about {show(tick)} each turn for {valueAt(dots[0]?.turns ?? 0, level)} turns, before any
          buffs.
        </p>
      )}
      <div className="two">
        <section>
          <h3>{unit.character}&apos;s numbers</h3>
          <StatsEditor key={unit.slug} unit={unit} />
          <h3>Target</h3>
          <FoeEditor />
        </section>
        <section>
          <h3>Buffs up when it lands</h3>
          <div className="numbers">
            {(Object.keys(BUFFS) as (keyof Buffs)[]).map((key) => (
              <NumberField
                key={key}
                label={BUFFS[key]}
                unit="%"
                value={buffs[key]}
                max={5000}
                onChange={(value) => {
                  setBuffs({ ...buffs, [key]: value });
                }}
              />
            ))}
            <NumberField
              label="Chains already there"
              value={chains}
              max={99}
              onChange={(n) => {
                setChains(Math.round(n));
              }}
            />
          </div>
          <div className="row">
            <button
              type="button"
              disabled={before.length === 0}
              title={before.length === 0 ? `${unit.character} has nobody acting first on ${team.name}` : undefined}
              onClick={() => {
                setBuffs(buffsFrom(unit, before, save.owned));
                setChains(before.reduce((sum, u) => sum + (u.skill?.chain ?? 0), 0));
              }}
            >
              Take them from {team.name}
            </button>
            <button
              type="button"
              onClick={() => {
                setBuffs(NONE);
                setChains(0);
              }}
            >
              Clear
            </button>
          </div>
        </section>
        <section>
          <h3>What multiplies it</h3>
          <table>
            <tbody>
              {factors.map(([name, value]) => (
                <tr key={name}>
                  <th scope="row">{name}</th>
                  <td>×{value.toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
        <section>
          <h3>What 50% more would add</h3>
          <ul className="bars">
            {gains.map(({ key, gain }) => (
              <li key={key}>
                <span>{BUFFS[key]}</span>
                <Meter max={Math.max(0.01, gains[0]?.gain ?? 1)} value={gain} />
                <span>+{Math.round(gain * 100)}%</span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
