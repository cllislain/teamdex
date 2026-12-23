import { useEffect, useMemo, useRef, useState } from 'react';
import { lineups } from '@teamdex/game-brown-dust-2';
import { useTeamdex } from '../context.ts';
import { Picture, Portrait } from '../ui/Picture.tsx';
import { matches } from '../units.ts';
import { APPS, GROUPS } from './apps.tsx';
import { Icon, type Sign } from './icons.tsx';

interface Props {
  readonly onClose: () => void;
  readonly onPower: (what: 'off' | 'restart') => void;
}
interface Hit {
  readonly id: string;
  readonly name: string;
  readonly about: string;
  readonly sign: Sign;
  readonly picture?: string | null;
  readonly run: () => void;
}

const LIMIT = 9;

/** The start menu: every app, and a search over everything. */
export function Start({ onClose, onPower }: Props) {
  const { units, characters, save, open, dispatch } = useTeamdex();
  const [text, setText] = useState('');
  const [at, setAt] = useState(0);
  const field = useRef<HTMLInputElement>(null);
  useEffect(() => {
    field.current?.focus();
  }, []);

  const go = (to: string) => () => {
    onClose();
    open(to);
  };
  const favourites = characters.filter((c) => save.favourites.includes(c.slug));

  const hits = useMemo((): readonly Hit[] => {
    if (text.trim() === '') return [];
    const then = (to: string) => () => {
      onClose();
      open(to);
    };
    const act = (name: string, about: string, sign: Sign, run: () => void): Hit => ({
      id: `a ${name}`,
      name,
      about,
      sign,
      run: () => {
        onClose();
        run();
      },
    });
    const { desk } = save;
    const all: Hit[] = [
      act('New team', 'Do it now', 'teams', () => {
        dispatch({ type: 'new-team', id: crypto.randomUUID() });
        open('/teams');
      }),
      act('Undo', 'Take the last change back', 'back', () => {
        dispatch({ type: 'undo' });
      }),
      act(
        desk.levels === 'full' ? 'Count my levels' : 'Count everyone at +5',
        'Battle, damage and SP',
        'battle',
        () => {
          dispatch({ type: 'desk', part: { levels: desk.levels === 'full' ? 'mine' : 'full' } });
        },
      ),
      act(desk.labels === 'ink' ? 'Light labels' : 'Dark labels', 'Look', 'desk', () => {
        dispatch({ type: 'desk', part: { labels: desk.labels === 'ink' ? 'paper' : 'ink' } });
      }),
      act(desk.volume > 0 ? 'Sound off' : 'Sound on', 'Sound', desk.volume > 0 ? 'mute' : 'sound', () => {
        dispatch({ type: 'desk', part: { volume: desk.volume > 0 ? 0 : 60 } });
      }),
      act('Close all windows', 'Do it now', 'close', () => {
        dispatch({ type: 'windows', change: () => [] });
      }),
      ...APPS.map((a): Hit => ({ id: a.id, name: a.name, about: a.about, sign: a.id, run: then(`/${a.id}`) })),
      ...characters.map((c): Hit => ({
        id: `c ${c.slug}`,
        name: c.name,
        about: `Character, ${c.costumes.length} ${c.costumes.length === 1 ? 'costume' : 'costumes'}`,
        sign: 'characters',
        picture: c.costumes[0]?.portrait ?? null,
        run: then(`/characters/${c.slug}`),
      })),
      ...units.map((u): Hit => ({
        id: `u ${u.id}`,
        name: `${u.character}, ${u.costume}`,
        about: u.skill?.skill ?? 'Costume',
        sign: 'costumes',
        picture: u.portrait,
        run: then(`/characters/${u.slug}?costume=${u.id}`),
      })),
      ...save.teams.map((t): Hit => ({
        id: `t ${t.id}`,
        name: t.name,
        about: 'Your team',
        sign: 'teams',
        run: () => {
          dispatch({ type: 'switch-team', id: t.id });
          then('/teams')();
        },
      })),
      ...lineups.map((l): Hit => ({
        id: `l ${l.id}`,
        name: l.name,
        about: 'Meta team',
        sign: 'lineups',
        run: then(`/lineups?q=${encodeURIComponent(l.name)}`),
      })),
      ...save.files.map((f): Hit => ({
        id: `f ${f.id}`,
        name: f.name,
        about: 'Note',
        sign: 'files',
        run: then(`/files/${f.id}`),
      })),
    ];
    const found = all.filter((h) => matches(text, `${h.name} ${h.about}`));
    // "dominant" is as much the start of "Valze, Dominant Santa" as "valze" is.
    const typed = text.trim().toLowerCase();
    const starts = (h: Hit) =>
      h.name
        .toLowerCase()
        .split(', ')
        .some((part) => part.startsWith(typed))
        ? 0
        : 1;
    return found.toSorted((a, b) => starts(a) - starts(b)).slice(0, LIMIT);
  }, [text, units, characters, save, open, onClose, dispatch]);

  return (
    <div className="start" role="dialog" aria-label="All apps">
      <div className="start-search">
        <Icon sign="search" />
        <input
          ref={field}
          type="text"
          role="combobox"
          aria-expanded={hits.length > 0}
          aria-controls="hits"
          aria-activedescendant={hits[at] ? `hit-${at}` : undefined}
          aria-label="Search everything"
          placeholder="Search characters, costumes, teams, apps"
          autoComplete="off"
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setAt(0);
          }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') setAt((at + 1) % Math.max(1, hits.length));
            else if (e.key === 'ArrowUp') setAt((at - 1 + hits.length) % Math.max(1, hits.length));
            else if (e.key === 'Enter') hits[at]?.run();
            else return;
            e.preventDefault();
          }}
        />
      </div>
      {text.trim() !== '' ? (
        <ul className="hits" id="hits" role="listbox" aria-label="Results">
          {hits.map((h, i) => (
            <li
              key={h.id}
              id={`hit-${i}`}
              role="option"
              aria-selected={i === at}
              onPointerMove={() => {
                setAt(i);
              }}
              onClick={h.run}
              data-costume={h.id.startsWith('u ') ? h.id.slice(2) : undefined}
            >
              {h.picture === undefined ? (
                <Icon sign={h.sign} />
              ) : (
                <Picture src={h.picture} name={h.name} className="tiny" />
              )}
              <span>{h.name}</span>
              <small>{h.about}</small>
            </li>
          ))}
          {hits.length === 0 && <li className="none">Nothing has that name.</li>}
        </ul>
      ) : (
        <div className="start-apps">
          {GROUPS.map((group) => (
            <section key={group}>
              <h3>{group}</h3>
              <ul>
                {APPS.filter((a) => a.group === group).map((a) => (
                  <li key={a.id}>
                    <button type="button" data-key={a.id} data-group={a.group} onClick={go(`/${a.id}`)}>
                      <span className="app-tile" data-app={a.id}>
                        <Icon sign={a.id} />
                      </span>
                      <span>
                        {a.name}
                        <small>{a.about}</small>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
      <footer>
        <span className="start-favourites">
          {favourites.slice(0, 8).map((c) => (
            <button key={c.slug} type="button" title={c.name} aria-label={c.name} onClick={go(`/characters/${c.slug}`)}>
              {c.costumes[0] && <Portrait unit={c.costumes[0]} className="tiny" />}
            </button>
          ))}
        </span>
        <button
          type="button"
          onClick={() => {
            onPower('restart');
          }}
        >
          Restart
        </button>
        <button
          type="button"
          onClick={() => {
            onPower('off');
          }}
        >
          <Icon sign="power" /> Shut down
        </button>
      </footer>
    </div>
  );
}
