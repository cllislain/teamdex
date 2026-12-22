import { brownDust2 as pack, linesAt, lineups } from '@teamdex/game-brown-dust-2';
import type { Teamdex } from './context.ts';
import { gameDay, inWords, isDone, untilReset } from './days.ts';
import { APPS } from './desk/apps.tsx';
import { hideAll } from './desk/windows.ts';
import { playTeam } from './fighters.ts';
import { ACCENTS } from './save.ts';
import { currentTeam } from './state.ts';
import { turnOne } from './team-rules.ts';
import { matches, spOf, type Unit } from './units.ts';

export type Line = string | { readonly text: string; readonly to: string };
type Run = (words: string, desk: Teamdex) => readonly Line[];

const list = (units: readonly Unit[]): readonly Line[] => [
  ...units.slice(0, 20).map((u) => ({ text: u.name, to: `/characters/${u.slug}?costume=${u.id}` })),
  ...(units.length > 20 ? [`and ${units.length - 20} more`] : units.length === 0 ? ['Nobody has that name.'] : []),
];
const link = (u: Unit): Line => ({ text: u.name, to: `/characters/${u.slug}?costume=${u.id}` });
/** The one unit a name means, or what to say instead. */
function one(words: string, units: readonly Unit[]): Unit | readonly Line[] {
  if (words === '') return ['Whose? Add a name.'];
  const found = units.filter((u) => matches(words, u.name));
  const [first] = found;
  return first && found.length === 1 ? first : found.length > 1 ? ['Which one?', ...list(found)] : list([]);
}
const isUnit = (x: Unit | readonly Line[]): x is Unit => !Array.isArray(x);
const today = ({ save }: Teamdex) => gameDay(Date.now(), save.desk.resetHour);

/** Every command, with what help says about it. */
export const COMMANDS: Readonly<Record<string, readonly [about: string, run: Run]>> = {
  help: ['this list', () => Object.entries(COMMANDS).map(([name, [about]]) => `${name.padEnd(14)}${about}`)],
  apps: ['every app', () => APPS.map((a) => ({ text: `${a.id.padEnd(14)}${a.about}`, to: `/${a.id}` }))],
  open: [
    'open an app or a character: open rou',
    (words, { open, characters }) => {
      const app = APPS.find((a) => a.id === words.toLowerCase() || a.name.toLowerCase() === words.toLowerCase());
      const person = characters.find((c) => matches(words, c.name));
      if (words === '' || (!app && !person)) return ['There is no app or character with that name.'];
      open(app ? `/${app.id}` : `/characters/${person?.slug ?? ''}`);
      return [`Opening ${app?.name ?? person?.name ?? ''}.`];
    },
  ],
  find: ['find costumes: find valze', (words, { units }) => list(units.filter((u) => matches(words, u.name)))],
  show: [
    'what a skill does: show dominant santa',
    (words, { units, save }) => {
      const unit = one(words, units);
      if (!isUnit(unit)) return unit;
      const level = save.owned[unit.id] ?? 5;
      return [
        link(unit),
        `${spOf(unit, save) ?? '?'} SP, at +${level}`,
        ...(unit.skill ? linesAt(unit.skill, level) : ['Nobody lists this skill yet.']),
      ];
    },
  ],
  own: [
    'set a level: own dominant santa 2 (or none)',
    (words, { units, dispatch }) => {
      const [, name = '', level = ''] = /^(.*?)\s+\+?(\d|none)$/.exec(words) ?? [];
      if (level === '' || Number(level) > 5) return ['Say it like this: own dominant santa 2'];
      const unit = one(name, units);
      if (!isUnit(unit)) return unit;
      dispatch({ type: 'own', unitId: unit.id, level: level === 'none' ? null : Number(level) });
      return [level === 'none' ? `${unit.name} is not yours any more.` : `${unit.name} is now +${level}.`];
    },
  ],
  team: [
    'the open team and its first turn',
    (_, { save, byId }) => {
      const team = currentTeam(save);
      const { spent, start, short } = turnOne(pack, byId, team, (id) => {
        const unit = byId.get(id);
        return unit ? spOf(unit, save) : null;
      });
      return [
        { text: team.name, to: '/teams' },
        ...team.slots.flatMap((s) => {
          const unit = byId.get(s.unitId);
          return unit ? [link(unit)] : [];
        }),
        `Turn 1: ${spent} of ${start} SP${short > 0 ? `, ${short} short` : ''}`,
      ];
    },
  ],
  teams: [
    'all your teams',
    (_, { save }) => save.teams.map((t) => `${t.id === save.currentId ? '* ' : '  '}${t.name}`),
  ],
  use: [
    'open another team: use valze',
    (words, { save, dispatch }) => {
      const team = save.teams.find((t) => matches(words, t.name));
      if (words === '' || !team) return ['No team has that name.'];
      dispatch({ type: 'switch-team', id: team.id });
      return [`${team.name} is open.`];
    },
  ],
  meta: [
    'meta teams with someone: meta valze',
    (words, { byId }) => {
      const found = lineups.filter((l) =>
        matches(words, `${l.name} ${l.members.map((m) => byId.get(m.unitId)?.name ?? '').join(' ')}`),
      );
      if (found.length === 0) return ['No meta team has them.'];
      return found.slice(0, 15).map((l) => ({ text: l.name, to: `/lineups?q=${encodeURIComponent(l.name)}` }));
    },
  ],
  fight: [
    'average damage of the open team',
    (_, { save, byId }) => {
      const team = currentTeam(save);
      const log = playTeam(team, byId, save, pack.sharedResource?.start ?? 0);
      return [
        ...log.turns.map((t) => {
          const hits = t.actions.reduce((sum, a) => sum + a.damage, 0) + t.ticks.reduce((sum, d) => sum + d.damage, 0);
          return `Turn ${t.turn}: ${Math.round(hits).toLocaleString('en')}`;
        }),
        `Together: ${Math.round(log.total).toLocaleString('en')}`,
      ];
    },
  ],
  today: [
    'what is left to do',
    (_, desk) => {
      const left = desk.save.tasks.filter((t) => !isDone(t.done, t.every, today(desk)));
      const reset = `Reset in ${inWords(untilReset(Date.now(), desk.save.desk.resetHour))}`;
      return [...(left.length > 0 ? left.map((t) => `[ ] ${t.text}`) : ['Everything is done.']), reset];
    },
  ],
  done: [
    'tick something off: done daily missions',
    (words, desk) => {
      const task = desk.save.tasks.find((t) => matches(words, t.text));
      if (words === '' || !task) return ['Nothing on the list is called that.'];
      const tasks = desk.save.tasks.map((t) => (t === task ? { ...t, done: today(desk) } : t));
      desk.dispatch({ type: 'set', part: { tasks } });
      return [`[x] ${task.text}`];
    },
  ],
  theme: [
    'black or white',
    (words, { dispatch }) => {
      const theme = /^(?:white|light)$/i.test(words) ? 'light' : /^(?:black|dark)$/i.test(words) ? 'dark' : null;
      if (!theme) return ['theme black, or theme white'];
      dispatch({ type: 'set', part: { theme } });
      return ['Done.'];
    },
  ],
  lights: [
    `the colour of the lights: ${ACCENTS.join(', ')}`,
    (words, { dispatch }) => {
      const accent = ACCENTS.find((a) => a === words.toLowerCase());
      if (!accent) return [`One of ${ACCENTS.join(', ')}.`];
      dispatch({ type: 'desk', part: { accent } });
      return ['Done.'];
    },
  ],
  roll: ['a number from 1 to 100', () => [String(1 + Math.floor(Math.random() * 100))]],
  desktop: [
    'hide every window',
    (_, { dispatch }) => {
      dispatch({ type: 'windows', change: hideAll });
      return [];
    },
  ],
  clear: ['empty this screen', () => []],
};

/** Runs one typed line. */
export function runLine(text: string, desk: Teamdex): readonly Line[] {
  const [name = '', ...rest] = text.trim().split(/\s+/);
  const command = Object.hasOwn(COMMANDS, name.toLowerCase()) ? COMMANDS[name.toLowerCase()] : undefined;
  if (!command) return [`There is no command called ${name}. Type help to see them all.`];
  return command[1](rest.join(' '), desk);
}
