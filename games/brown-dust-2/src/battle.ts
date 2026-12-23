import type { Damage, Element } from './attributes.ts';
import { powerAt, valueAt, type Skill, type SkillBuff } from './skills.ts';

/** What a unit's character screen says, before any buffs. Percentages as the game shows them. */
export interface Stats {
  readonly hp: number;
  /** ATK for physical units, M.ATK for magic ones. */
  readonly attack: number;
  readonly critRate: number;
  readonly critDamage: number;
  /** Damage bonus with elemental advantage. Everyone starts at 50. */
  readonly property: number;
}

export interface Fighter {
  readonly id: string;
  readonly element: Element | null;
  readonly damage: Damage;
  readonly skill: Skill | null;
  readonly level: number;
  /** null while nobody has checked it. */
  readonly sp: number | null;
  readonly cooldown: number | null;
  readonly stats: Stats;
  /** Waits until turn 3. */
  readonly held: boolean;
}

export interface Foe {
  readonly def: number;
  readonly mres: number;
  readonly element: Element | null;
  /** How many enemies an attack hits. */
  readonly targets: number;
}

export interface BattleRules {
  /** The last turn the team acts on. The team acts on turns 1, 3, 5 and so on. */
  readonly lastTurn: number;
  readonly spStart: number;
  readonly spMax: number;
  readonly spPerTurn: number;
  readonly spPerBasic: number;
}

export type Choice = 'skill' | 'basic' | 'skip';

export interface ActionLog {
  readonly id: string;
  readonly did: Choice;
  /** Why the skill was not used, when the plan wanted it. */
  readonly why: 'sp' | 'cooldown' | 'unknown' | null;
  readonly cost: number;
  readonly hits: readonly number[];
  readonly damage: number;
  /** Chains on the target after it. */
  readonly chains: number;
}

export interface TurnLog {
  readonly turn: number;
  readonly spBefore: number;
  readonly spAfter: number;
  readonly actions: readonly ActionLog[];
  /** Damage over time since the team's last turn, by who caused it. */
  readonly ticks: readonly { readonly id: string; readonly name: string; readonly damage: number }[];
}

export interface BattleLog {
  readonly turns: readonly TurnLog[];
  readonly total: number;
  readonly byUnit: ReadonlyMap<string, number>;
}

interface Live {
  readonly stat: SkillBuff['stat'];
  readonly value: number;
  readonly until: number;
  readonly from: string;
  /** Who has it. null: the whole team, or the enemy. */
  readonly owner: string | null;
  readonly buff: SkillBuff;
}
interface Dot {
  readonly from: string;
  readonly name: string;
  readonly damage: number;
  readonly until: number;
}

const BEATS: Readonly<Record<Element, Element>> = {
  fire: 'wind',
  wind: 'water',
  water: 'fire',
  light: 'dark',
  dark: 'light',
};
const BASIC_PERCENT = 100;
const MAX_CHAINS = 100;

/** Everything one hit is made of, summed up. Percentages. */
export interface HitParts {
  /** The stat it scales with. */
  readonly base: number;
  readonly percent: number;
  /** ATK or M.ATK buffs. */
  readonly raise: number;
  readonly critRate: number;
  readonly critDamage: number;
  /** Chains on the target, this hit counted. */
  readonly chains: number;
  /** Augmentation and vulnerability together. */
  readonly more: number;
  /** Property damage, or null without the better element. */
  readonly property: number | null;
  /** The target's DEF or M.RES after shred. */
  readonly armor: number;
  readonly kind?: 'fixed' | 'pure' | undefined;
}

/** What each part multiplies the hit by. Fixed damage only listens to chains and elements. */
export function multipliers(hit: HitParts) {
  const fixed = hit.kind === 'fixed';
  const rate = Math.min(100, Math.max(0, hit.critRate)) / 100;
  // Crit rate above 100% turns into crit damage, six for one.
  const crit = 1 + (hit.critDamage + 6 * Math.max(0, hit.critRate - 100)) / 100;
  return {
    raise: fixed ? 1 : 1 + hit.raise / 100,
    /** Averaged over hits that crit and hits that do not. */
    average: fixed ? 1 : 1 + rate * (crit - 1),
    crit: fixed ? 1 : crit,
    chains: 1 + 0.1 * Math.min(MAX_CHAINS, Math.max(0, hit.chains)),
    more: fixed ? 1 : 1 + hit.more / 100,
    property: hit.property === null ? 1 : 1 + hit.property / 100,
    armor: hit.kind === undefined ? 1 - Math.min(90, Math.max(0, hit.armor)) / 100 : 1,
  };
}

/** The damage of one hit: without a crit, with one, and on average. */
export function hitDamage(hit: HitParts): { readonly plain: number; readonly crit: number; readonly average: number } {
  const m = multipliers(hit);
  const plain = hit.base * (hit.percent / 100) * m.raise * m.chains * m.more * m.property * m.armor;
  return { plain, crit: plain * m.crit, average: plain * m.average };
}

export const hasAdvantage = (mine: Element | null, theirs: Element | null): boolean =>
  mine !== null && theirs !== null && BEATS[mine] === theirs;

/**
 * Plays the team's turns by the known damage formula and adds up what an average run deals to the main target. It is an
 * estimate: Burst, extra potentials, positions, energy guards, counters and the enemy's own moves are not in it.
 */
export function fight(
  team: readonly Fighter[],
  foe: Foe,
  rules: BattleRules,
  plan: (id: string, turn: number) => Choice = () => 'skill',
): BattleLog {
  let live: Live[] = [];
  let dots: Dot[] = [];
  let waiting: { readonly buff: SkillBuff; readonly value: number; readonly turns: number; readonly from: string }[] =
    [];
  const ready = new Map<string, number>();
  const fever = new Map<string, readonly number[]>();
  const byUnit = new Map(team.map((f) => [f.id, 0]));
  const turns: TurnLog[] = [];
  let sp = rules.spStart;
  let chains = 0;

  const deal = (id: string, amount: number) => byUnit.set(id, (byUnit.get(id) ?? 0) + amount);
  const stacksOf = (id: string, turn: number) => (fever.get(id) ?? []).filter((until) => until >= turn).length;
  const sum = (stat: Live['stat'], owner: string | null, turn: number, keep: (b: SkillBuff) => boolean = () => true) =>
    live.reduce(
      (all, b) =>
        b.stat === stat && b.until >= turn && (b.owner === null || b.owner === owner) && keep(b.buff)
          ? all + b.value
          : all,
      0,
    );

  /** One hit (or one tick) on the main target, averaged over crits. */
  function hit(
    f: Fighter,
    percent: number,
    of: string,
    turn: number,
    kind: 'fixed' | 'pure' | undefined,
    dot: boolean,
  ) {
    const more = sum(
      'damage',
      f.id,
      turn,
      (b) =>
        (b.chainsMax === undefined || chains <= b.chainsMax) && (b.chainsMin === undefined || chains >= b.chainsMin),
    );
    const weak = sum(
      'vulnerable',
      null,
      turn,
      (b) => b.only === undefined || b.only === f.damage || b.only === f.element || (dot && b.only === 'dot'),
    );
    const physical = f.damage === 'physical';
    return hitDamage({
      base: of === 'hp' ? f.stats.hp : of === 'guard' ? 0 : f.stats.attack,
      percent,
      raise: of === 'atk' || of === 'matk' ? sum(of, f.id, turn) : 0,
      critRate: f.stats.critRate + sum('crit-rate', f.id, turn),
      critDamage: f.stats.critDamage + sum('crit-dmg', f.id, turn),
      chains: dot ? 0 : chains,
      more: more + weak,
      property: hasAdvantage(f.element, foe.element) ? f.stats.property + sum('property', f.id, turn) : null,
      armor: physical ? foe.def - sum('def', null, turn) : foe.mres - sum('mres', null, turn),
      kind,
    }).average;
  }

  function give(f: Fighter, buff: SkillBuff, turn: number, hits: number) {
    const v = buff.main ?? buff.value;
    // Counts, such as SP or chains, do not grow like percentages do.
    const isCount = ['sp', 'sp-hit', 'bloodfever', 'cooldown', 'chain'].includes(buff.stat);
    const amount = f.skill && !isCount ? powerAt(f.skill, v, f.level) : valueAt(v, f.level);
    const lasts = valueAt(buff.turns, f.level);
    if (buff.stat === 'sp') sp += amount;
    else if (buff.stat === 'sp-hit') sp += amount * hits;
    else if (buff.stat === 'bloodfever') {
      const count = buff.perDot === true ? dots.filter((d) => d.until >= turn).length * amount : amount;
      const now = (fever.get(f.id) ?? []).filter((until) => until >= turn);
      const added = Array.from({ length: count }, () => turn + lasts - 1);
      fever.set(f.id, [...now, ...added].slice(-(buff.max ?? 20)));
    } else if (buff.who === 'next') waiting.push({ buff, value: amount, turns: lasts, from: f.id });
    else {
      const owner = buff.who === 'self' ? f.id : null;
      const key = (b: Live) =>
        `${b.from} ${b.stat} ${b.owner ?? ''} ${b.buff.only ?? ''} ${valueAt(b.buff.turns, f.level)}`;
      const next: Live = { stat: buff.stat, value: amount, until: turn + lasts - 1, from: f.id, owner, buff };
      live = [...live.filter((b) => key(b) !== key(next)), next];
    }
  }

  function useSkill(f: Fighter, skill: Skill, turn: number): readonly number[] {
    const { attack } = skill;
    const buffs = skill.buffs ?? [];
    for (const b of buffs) if (b.after !== true && b.stat !== 'sp-hit') give(f, b, turn, 0);
    const hits: number[] = [];
    if (attack) {
      const { instead } = attack;
      const count = valueAt(attack.hits, f.level);
      let percent = powerAt(skill, attack.main ?? attack.percent, f.level);
      const bleeds = dots.filter((d) => d.until >= turn && d.name === 'Bleed').length;
      const after = chains + count;
      const holds = {
        dot: dots.some((d) => d.until >= turn),
        bleed: bleeds > 0,
        vulnerable: live.some((b) => b.stat === 'vulnerable' && b.until >= turn),
        'chains-min': after >= (instead?.count ?? 0),
        'chains-max': after <= (instead?.count ?? 0),
      };
      if (instead && holds[instead.when]) {
        percent = powerAt(skill, instead.percent, f.level) * (instead.when === 'bleed' ? bleeds : 1);
      }
      if (attack.per) percent *= stacksOf(f.id, turn);
      if (attack.perTarget !== undefined) percent *= 1 + (valueAt(attack.perTarget, f.level) * foe.targets) / 100;
      for (let i = 0; i < count; i++) {
        chains += 1 + sum('chain', f.id, turn);
        hits.push(hit(f, percent, attack.of, turn, attack.kind, false));
      }
      if (instead?.when === 'bleed' && bleeds > 0) dots = dots.filter((d) => d.name !== 'Bleed');
    }
    for (const d of skill.dots ?? []) {
      const more = 1 + (5 * stacksOf(f.id, turn)) / 100;
      const damage = hit(f, powerAt(skill, d.percent, f.level), d.of, turn, undefined, true) * more;
      const next = { from: f.id, name: d.name, damage, until: turn + valueAt(d.turns, f.level) - 1 };
      dots = [...dots.filter((x) => d.stacks === true || x.from !== f.id || x.name !== d.name), next];
    }
    for (const b of buffs) if (b.after === true || b.stat === 'sp-hit') give(f, b, turn, hits.length);
    return hits;
  }

  function act(f: Fighter, turn: number): ActionLog {
    const wants = plan(f.id, turn);
    // "The next ally to act" means the next one who attacks.
    const attacks = wants === 'basic' || f.skill?.attack !== undefined;
    for (const w of attacks ? waiting : []) {
      if (w.buff.stat === 'cooldown') ready.set(f.id, (ready.get(f.id) ?? 0) - w.value);
      else
        live = [
          ...live,
          { stat: w.buff.stat, value: w.value, until: turn + w.turns - 1, from: w.from, owner: f.id, buff: w.buff },
        ];
    }
    if (attacks) waiting = [];
    const cost = f.sp ?? 0;
    const why =
      wants !== 'skill'
        ? null
        : f.skill === null || f.sp === null
          ? ('unknown' as const)
          : (ready.get(f.id) ?? 0) > turn
            ? ('cooldown' as const)
            : cost > sp
              ? ('sp' as const)
              : null;
    if (wants === 'skip') return { id: f.id, did: 'skip', why: null, cost: 0, hits: [], damage: 0, chains };
    if (wants === 'skill' && why === null && f.skill) {
      sp -= cost;
      const hits = useSkill(f, f.skill, turn);
      ready.set(f.id, turn + (f.cooldown ?? 0));
      const damage = hits.reduce((a, b) => a + b, 0);
      deal(f.id, damage);
      return { id: f.id, did: 'skill', why: null, cost, hits, damage, chains };
    }
    chains += 1 + sum('chain', f.id, turn);
    const damage = hit(f, BASIC_PERCENT, f.damage === 'physical' ? 'atk' : 'matk', turn, undefined, false);
    sp += rules.spPerBasic;
    deal(f.id, damage);
    return { id: f.id, did: 'basic', why, cost: 0, hits: [damage], damage, chains };
  }

  for (let turn = 1; turn <= rules.lastTurn; turn += 2) {
    if (turn > 1) sp += rules.spPerTurn;
    sp = Math.min(sp, Math.max(rules.spMax, rules.spStart));
    const spBefore = sp;
    chains = 0;
    const acting = team.filter((f) => !f.held || turn >= 3);
    const actions: ActionLog[] = [];
    for (const f of acting) actions.push(act(f, turn));
    // Damage over time lands at the end of this turn and of the enemy's turn after it.
    const ticks = [turn, turn + 1].flatMap((t) => dots.filter((d) => d.until >= t));
    const grouped = new Map<string, { id: string; name: string; damage: number }>();
    for (const d of ticks) {
      const key = `${d.from} ${d.name}`;
      const old = grouped.get(key);
      grouped.set(key, { id: d.from, name: d.name, damage: (old?.damage ?? 0) + d.damage });
      deal(d.from, d.damage);
    }
    for (const t of [turn, turn + 1]) sp += sum('sp-turn', null, t);
    turns.push({ turn, spBefore, spAfter: Math.min(sp, rules.spMax), actions, ticks: [...grouped.values()] });
    dots = dots.filter((d) => d.until >= turn + 2);
  }
  const total = [...byUnit.values()].reduce((a, b) => a + b, 0);
  return { turns, total, byUnit };
}
