import { brownDust2 as pack } from '@teamdex/game-brown-dust-2';
import { useEffect, useLayoutEffect, useMemo, useReducer, useRef, useState, useSyncExternalStore } from 'react';
import { sendSave } from './api.ts';
import { CharacterPage } from './pages/CharacterPage.tsx';
import { Characters } from './pages/Characters.tsx';
import { Costumes } from './pages/Costumes.tsx';
import { Gear } from './pages/Gear.tsx';
import { Teams } from './pages/Teams.tsx';
import { Link, useAddress } from './router.tsx';
import type { Save, Start } from './save.ts';
import { Saver, type SaveStatus } from './saver.ts';
import { createReducer, initialState } from './state.ts';
import { buildCharacters, type Unit } from './units.ts';

const darkSystem = matchMedia('(prefers-color-scheme: dark)');
const watchSystem = (changed: () => void) => {
  darkSystem.addEventListener('change', changed);
  return () => {
    darkSystem.removeEventListener('change', changed);
  };
};

const PAGES = [
  ['characters', 'Characters'],
  ['costumes', 'Costumes'],
  ['gear', 'Gear'],
  ['teams', 'Teams'],
] as const;

const STATUS: Readonly<Record<SaveStatus, string>> = {
  saved: 'Saved',
  saving: 'Saving',
  failed: 'Not saved. Is teamdex still running?',
};

interface Props {
  readonly save: Save;
  readonly units: readonly Unit[];
  readonly pictures: Start['pictures'];
  /** Units in the save that no longer exist. */
  readonly lost: readonly string[];
}

export function App({ save, units, pictures, lost }: Props) {
  const byId = useMemo(() => new Map(units.map((u) => [u.id, u])), [units]);
  const characters = useMemo(() => buildCharacters(units, pictures), [units, pictures]);
  const reducer = useMemo(() => createReducer(pack, byId), [byId]);
  const [state, dispatch] = useReducer(reducer, null, () => ({
    ...initialState(save),
    note: lost.length > 0 ? { text: `Left out, because nobody knows them any more: ${lost.join(', ')}.` } : null,
  }));
  const [status, setStatus] = useState<SaveStatus>('saved');
  const [saver] = useState(() => new Saver(sendSave, setStatus));
  const firstSave = useRef(state.save);
  const { path } = useAddress();
  const [page = 'characters', slug] = path.split('/').filter(Boolean);
  const character = page === 'characters' && slug !== undefined ? characters.find((c) => c.slug === slug) : undefined;

  const systemDark = useSyncExternalStore(watchSystem, () => darkSystem.matches);
  const theme = state.save.theme ?? (systemDark ? 'dark' : 'light');
  const other = theme === 'dark' ? 'light' : 'dark';

  useEffect(() => {
    if (state.save !== firstSave.current) saver.change(state.save);
  }, [saver, state.save]);

  useEffect(() => {
    const leave = () => {
      if (saver.unsaved) void sendSave(saver.unsaved, true);
    };
    addEventListener('pagehide', leave);
    return () => {
      removeEventListener('pagehide', leave);
    };
  }, [saver]);

  useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  useEffect(() => {
    const title = character?.name ?? PAGES.find(([id]) => id === page)?.[1];
    document.title = title === undefined ? 'teamdex' : `${title} - teamdex`;
  }, [character, page]);

  useEffect(() => {
    if (page !== 'teams') return;
    const keyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') dispatch({ type: 'dismiss' });
      const typing = e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement;
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key === 'z' && !typing) {
        e.preventDefault();
        dispatch({ type: 'undo' });
      }
    };
    addEventListener('keydown', keyDown);
    return () => {
      removeEventListener('keydown', keyDown);
    };
  }, [page]);

  const { owned, gear } = state.save;
  const open = () => {
    if (character) {
      return <CharacterPage key={character.slug} character={character} save={state.save} dispatch={dispatch} />;
    }
    if (slug === undefined && page === 'characters') return <Characters characters={characters} owned={owned} />;
    if (slug === undefined && page === 'costumes') return <Costumes units={units} owned={owned} dispatch={dispatch} />;
    if (slug === undefined && page === 'gear') return <Gear characters={characters} gear={gear} />;
    if (slug === undefined && page === 'teams') {
      return <Teams state={state} units={units} byId={byId} dispatch={dispatch} />;
    }
    return (
      <main>
        <h1>Not found</h1>
        <p>
          There is no page here. <Link to="/characters">See all characters</Link>
        </p>
      </main>
    );
  };

  return (
    <>
      <header>
        <Link to="/characters" className="brand">
          teamdex
        </Link>
        <nav aria-label="Pages">
          {PAGES.map(([id, name]) => (
            <Link key={id} to={`/${id}`} aria-current={page === id ? 'page' : undefined}>
              {name}
            </Link>
          ))}
        </nav>
        <span className={status === 'failed' ? 'status bad' : 'status'} role="status">
          {STATUS[status]}
        </span>
        <button
          type="button"
          aria-label={`${other} theme`}
          onClick={() => {
            dispatch({ type: 'theme', theme: other });
          }}
        >
          {other === 'dark' ? 'Dark' : 'Light'}
        </button>
      </header>
      {open()}
      <footer>
        Unofficial fan project. Brown Dust 2 belongs to NEOWIZ. Costume list and skills from the{' '}
        <a href="https://browndust2.miraheze.org/" target="_blank" rel="noreferrer">
          Brown Dust 2 Wiki
        </a>{' '}
        (CC BY-SA 4.0). SP, cooldown, damage type and role from{' '}
        <a href="https://www.gamekee.com/zsca2/" target="_blank" rel="noreferrer">
          GameKee
        </a>
        .
      </footer>
    </>
  );
}
