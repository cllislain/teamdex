import { lazy, type ComponentType } from 'react';
import { CharacterPage } from '../apps/CharacterPage.tsx';
import { Characters } from '../apps/Characters.tsx';
import { Bin } from '../apps/Bin.tsx';
import { Codes } from '../apps/Codes.tsx';
import { Costumes } from '../apps/Costumes.tsx';
import { DamageApp } from '../apps/Damage.tsx';
import { FileWindow, Files } from '../apps/Files.tsx';
import { Gear } from '../apps/Gear.tsx';
import { Guide } from '../apps/Guide.tsx';
import { Lineups } from '../apps/Lineups.tsx';
import { Mine } from '../apps/Mine.tsx';
import { Maker } from '../apps/Maker.tsx';
import { Memory } from '../apps/Memory.tsx';
import { News } from '../apps/News.tsx';
import { Pulls } from '../apps/Pulls.tsx';
import { Settings } from '../apps/Settings.tsx';
import { Skills } from '../apps/Skills.tsx';
import { Teams } from '../apps/Teams.tsx';
import { Terminal } from '../apps/Terminal.tsx';
import { Tiers } from '../apps/Tiers.tsx';
import { Today } from '../apps/Today.tsx';
import type { Teamdex } from '../context.ts';
import type { Sign } from './icons.tsx';
import type { Size } from './windows.ts';

const Battle = lazy(async () => ({ default: (await import('../apps/Battle.tsx')).Battle }));
const Gallery = lazy(async () => ({ default: (await import('../apps/Gallery.tsx')).Gallery }));

export interface App {
  readonly id: Exclude<Sign, 'search'>;
  readonly name: string;
  /** What it is for, in a few words. Search looks here too. */
  readonly about: string;
  readonly size: Size;
  readonly View: ComponentType;
  /** Has a key on the console. */
  readonly pinned?: boolean;
  readonly group: 'Database' | 'Teams' | 'Every day' | 'Console';
}

export const APPS: readonly App[] = [
  {
    id: 'characters',
    name: 'Characters',
    about: 'All 88, with filters',
    size: { w: 980, h: 660 },
    View: Characters,
    pinned: true,
    group: 'Database',
  },
  {
    id: 'costumes',
    name: 'Costumes',
    about: 'All 194, sorted and filtered',
    size: { w: 1040, h: 680 },
    View: Costumes,
    pinned: true,
    group: 'Database',
  },
  {
    id: 'mine',
    name: 'My costumes',
    about: 'What you own, read from screenshots',
    size: { w: 900, h: 680 },
    View: Mine,
    group: 'Database',
  },
  {
    id: 'skills',
    name: 'Skill finder',
    about: 'Who gives which buff',
    size: { w: 900, h: 660 },
    View: Skills,
    group: 'Database',
  },
  {
    id: 'gear',
    name: 'Gear',
    about: 'Your pieces and exclusive gear',
    size: { w: 980, h: 660 },
    View: Gear,
    group: 'Database',
  },
  {
    id: 'gallery',
    name: 'Gallery',
    about: 'Every costume, up close in 3D',
    size: { w: 960, h: 620 },
    View: Gallery,
    pinned: true,
    group: 'Database',
  },
  {
    id: 'guide',
    name: 'Guide',
    about: 'Rules, damage formula, shortcuts',
    size: { w: 760, h: 640 },
    View: Guide,
    group: 'Database',
  },
  {
    id: 'teams',
    name: 'Teams',
    about: 'Build on the board',
    size: { w: 1180, h: 700 },
    View: Teams,
    pinned: true,
    group: 'Teams',
  },
  {
    id: 'maker',
    name: 'Team maker',
    about: 'The strongest teams from what you own',
    size: { w: 980, h: 720 },
    View: Maker,
    pinned: true,
    group: 'Teams',
  },
  {
    id: 'lineups',
    name: 'Meta teams',
    about: '100 PvE teams, copied in a click',
    size: { w: 900, h: 680 },
    View: Lineups,
    pinned: true,
    group: 'Teams',
  },
  {
    id: 'battle',
    name: 'Battle',
    about: 'Play your team turn by turn',
    size: { w: 1080, h: 720 },
    View: Battle,
    pinned: true,
    group: 'Teams',
  },
  {
    id: 'damage',
    name: 'Damage',
    about: 'One hit, every multiplier',
    size: { w: 860, h: 640 },
    View: DamageApp,
    pinned: true,
    group: 'Teams',
  },
  {
    id: 'tiers',
    name: 'Tier list',
    about: 'Rank costumes your way',
    size: { w: 980, h: 680 },
    View: Tiers,
    pinned: true,
    group: 'Teams',
  },
  {
    id: 'today',
    name: 'Today',
    about: 'Dailies, weeklies, reset',
    size: { w: 460, h: 600 },
    View: Today,
    pinned: true,
    group: 'Every day',
  },
  {
    id: 'pulls',
    name: 'Pulls',
    about: 'Odds and your pull log',
    size: { w: 760, h: 640 },
    View: Pulls,
    group: 'Every day',
  },
  {
    id: 'codes',
    name: 'Codes',
    about: 'Coupon codes to redeem',
    size: { w: 620, h: 560 },
    View: Codes,
    group: 'Every day',
  },
  { id: 'files', name: 'Notes', about: 'Text files', size: { w: 560, h: 480 }, View: Files, group: 'Every day' },
  { id: 'terminal', name: 'Terminal', about: 'Type help', size: { w: 680, h: 440 }, View: Terminal, group: 'Console' },
  {
    id: 'memory',
    name: 'Pairs',
    about: 'Match the portraits',
    size: { w: 620, h: 700 },
    View: Memory,
    group: 'Console',
  },
  {
    id: 'settings',
    name: 'Settings',
    about: 'Look, sound, backup',
    size: { w: 640, h: 640 },
    View: Settings,
    group: 'Console',
  },
  {
    id: 'bin',
    name: 'Bin',
    about: 'Deleted teams',
    size: { w: 520, h: 420 },
    View: Bin,
    group: 'Console',
  },
];
export const GROUPS = ['Database', 'Teams', 'Every day', 'Console'] as const;

const byId = new Map<string, App>(APPS.map((a) => [a.id, a]));
export const findApp = (id: string): App | undefined => byId.get(id);

export interface Opened {
  readonly title: string;
  readonly sign: Sign;
  readonly size: Size;
  readonly View: ComponentType;
}

/** What an address opens, or null when there is nothing there. */
export function resolve(to: string, { characters, save }: Pick<Teamdex, 'characters' | 'save'>): Opened | null {
  const [id = '', item, ...rest] = (to.split('?')[0] ?? '').split('/').filter(Boolean);
  const app = byId.get(id);
  if (!app || rest.length > 0) return null;
  if (item === undefined) return { title: app.name, sign: app.id, size: app.size, View: app.View };
  if (id === 'characters') {
    const character = characters.find((c) => c.slug === item);
    return character
      ? { title: character.name, sign: 'characters', size: { w: 940, h: 690 }, View: CharacterPage }
      : null;
  }
  if (id === 'guide' && item === 'new')
    return { title: "What's new", sign: 'guide', size: { w: 560, h: 640 }, View: News };
  if (id === 'files') {
    const file = save.files.find((f) => f.id === item);
    return file ? { title: file.name, sign: 'files', size: { w: 600, h: 520 }, View: FileWindow } : null;
  }
  return null;
}
