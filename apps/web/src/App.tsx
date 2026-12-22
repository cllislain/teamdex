import { brownDust2 as pack, skillsByUnit } from '@teamdex/game-brown-dust-2';
import {
  Component,
  Suspense,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { sendSave } from './api.ts';
import { TeamdexContext, type Teamdex } from './context.ts';
import { APPS, resolve } from './desk/apps.tsx';
import { Boot } from './desk/Boot.tsx';
import { Icon, Mark, type Sign } from './desk/icons.tsx';
import { play, setVolume } from './desk/sound.ts';
import { Start } from './desk/Start.tsx';
import { useDarkSystem, useDeskSize, useMinute, useStillness } from './desk/useDesk.ts';
import { Wallpaper } from './desk/Wallpaper.tsx';
import { Widgets } from './desk/Widgets.tsx';
import { Window } from './desk/Window.tsx';
import * as windows from './desk/windows.ts';
import type { Save, Start as StartData } from './save.ts';
import { Saver, type SaveStatus } from './saver.ts';
import type { BoardCard } from './scene/board.ts';
import { createReducer, currentTeam, initialState, type State } from './state.ts';
import { Portrait } from './ui/Picture.tsx';
import { buildCharacters, initials, type Unit } from './units.ts';

const STATUS: Readonly<Record<SaveStatus, string>> = {
  saved: 'Saved',
  saving: 'Saving',
  failed: 'Not saved. Is teamdex still running?',
};
/** Says that this tab has already gone through its start-up. */
const STARTED = 'teamdex:started';
const NO_CARDS: readonly BoardCard[] = [];

interface Props {
  readonly save: Save;
  readonly units: readonly Unit[];
  readonly pictures: StartData['pictures'];
  /** Units in the save that no longer exist. */
  readonly lost: readonly string[];
}

/** Keeps one broken app from taking the desktop with it. */
class Safe extends Component<{ readonly children: ReactNode }, { readonly broken: boolean }> {
  override state = { broken: false };
  static getDerivedStateFromError() {
    return { broken: true };
  }
  override render() {
    if (!this.state.broken) return this.props.children;
    return (
      <div className="app">
        <p>This app stopped working. Your save is safe.</p>
        <button
          type="button"
          onClick={() => {
            this.setState({ broken: false });
          }}
        >
          Start it again
        </button>
      </div>
    );
  }
}

function Clock({ clock24, onOpen }: { clock24: boolean; onOpen: () => void }) {
  const now = useMinute();
  return (
    <button
      type="button"
      className="clock"
      title={now.toLocaleDateString(undefined, { dateStyle: 'full' })}
      onClick={onOpen}
    >
      <time dateTime={now.toISOString()}>
        {now.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit', hour12: !clock24 })}
      </time>
      <small>{now.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</small>
    </button>
  );
}

export function App({ save: firstSave, units, pictures, lost }: Props) {
  const byId = useMemo(() => new Map(units.map((u) => [u.id, u])), [units]);
  const characters = useMemo(() => buildCharacters(units, pictures), [units, pictures]);
  const reducer = useMemo(() => createReducer(pack, byId), [byId]);
  const { desk, phone } = useDeskSize();
  const [state, dispatch] = useReducer(reducer, null, (): State => {
    // A link straight to a page opens that window on top of whatever was open before.
    const to = location.pathname + location.search;
    const opened = to === '/' ? null : resolve(to, { characters, save: firstSave });
    const start = opened
      ? {
          ...firstSave,
          desk: { ...firstSave.desk, windows: [...windows.open(firstSave.desk.windows, to, opened.size, desk)] },
        }
      : firstSave;
    const missing = to !== '/' && !opened;
    const text =
      lost.length > 0
        ? `Left out, because nobody knows them any more: ${lost.join(', ')}.`
        : missing
          ? `There is nothing at ${location.pathname}.`
          : null;
    return { ...initialState(start), note: text === null ? null : { text } };
  });
  const { save, note } = state;
  const [status, setStatus] = useState<SaveStatus>('saved');
  const [saver] = useState(() => new Saver(sendSave, setStatus));
  const [saved] = useState(save);
  const still = useStillness();
  const systemDark = useDarkSystem();
  const [power, setPower] = useState<'off' | 'starting' | 'on'>(() =>
    save.desk.startup && !still && sessionStorage.getItem(STARTED) === null ? 'starting' : 'on',
  );
  const [instant, setInstant] = useState(power === 'on');
  const [menu, setMenu] = useState(false);
  const [context, setContext] = useState<{ readonly x: number; readonly y: number } | null>(null);
  const [snap, setSnap] = useState<'full' | 'left' | 'right' | null>(null);

  const theme = save.theme ?? (systemDark ? 'dark' : 'light');
  const team = currentTeam(save);
  // The one who acts last is who the rest work for, so the room takes their colour.
  const lead = team.slots.findLast((s) => skillsByUnit.get(s.unitId)?.attack) ?? team.slots.at(-1);
  const element = lead ? byId.get(lead.unitId)?.attributes?.element : undefined;
  const accent = save.desk.accent === 'auto' ? (element ?? 'steel') : save.desk.accent;
  const list = save.desk.windows;
  const top = windows.topWindow(list);

  // ---- saving ----
  useEffect(() => {
    if (save !== saved) saver.change(save);
  }, [saver, save, saved]);
  useEffect(() => {
    const leave = () => {
      if (saver.unsaved) void sendSave(saver.unsaved, true);
    };
    addEventListener('pagehide', leave);
    return () => {
      removeEventListener('pagehide', leave);
    };
  }, [saver]);

  // ---- look and sound ----
  const [colours, setColours] = useState<Readonly<Record<string, string>>>({});
  useLayoutEffect(() => {
    const { dataset } = document.documentElement;
    dataset.theme = theme;
    dataset.accent = accent;
    const style = getComputedStyle(document.documentElement);
    const read = (name: string) => [name, style.getPropertyValue(`--${name}`).trim()] as const;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the colours live in the stylesheet; only the page knows them
    setColours(Object.fromEntries(['accent', 'fire', 'water', 'wind', 'light', 'dark', 'steel'].map(read)));
  }, [theme, accent]);
  useEffect(() => {
    setVolume(save.desk.volume);
  }, [save.desk.volume]);

  // ---- windows and the address bar ----
  const open = useCallback(
    (to: string) => {
      const opened = resolve(to, { characters, save });
      if (!opened) {
        dispatch({ type: 'say', text: `There is nothing at ${to}.` });
        return;
      }
      play('open');
      dispatch({ type: 'windows', change: (w) => windows.open(w, to, opened.size, desk) });
    },
    [characters, save, desk],
  );
  const openNow = useRef(open);
  useEffect(() => {
    openNow.current = open;
  }, [open]);
  const address = top?.to ?? '/';
  useEffect(() => {
    if (location.pathname + location.search === address) return;
    if (windows.keyOf(location.pathname) === windows.keyOf(address)) history.replaceState(null, '', address);
    else history.pushState(null, '', address);
  }, [address]);
  useEffect(() => {
    const back = () => {
      if (location.pathname === '/') dispatch({ type: 'windows', change: windows.hideAll });
      else openNow.current(location.pathname + location.search);
    };
    addEventListener('popstate', back);
    return () => {
      removeEventListener('popstate', back);
    };
  }, []);
  const title = top ? resolve(top.to, { characters, save })?.title : undefined;
  useEffect(() => {
    document.title = title === undefined ? 'teamdex' : `${title} - teamdex`;
  }, [title]);

  // ---- keys ----
  const topKey = top?.key;
  useEffect(() => {
    if (power !== 'on') return;
    const keyDown = (e: KeyboardEvent) => {
      const typing = e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement;
      const command = e.ctrlKey || e.metaKey;
      if (command && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setMenu((m) => !m);
      } else if (e.key === 'Escape') {
        setMenu(false);
        setContext(null);
        dispatch({ type: 'dismiss' });
      } else if (command && !e.shiftKey && e.key.toLowerCase() === 'z' && !typing) {
        e.preventDefault();
        dispatch({ type: 'undo' });
      } else if (e.altKey && e.key.toLowerCase() === 'w' && topKey !== undefined) {
        e.preventDefault();
        dispatch({ type: 'windows', change: (w) => windows.close(w, topKey) });
      } else if (e.altKey && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        dispatch({ type: 'windows', change: windows.hideAll });
      }
    };
    addEventListener('keydown', keyDown);
    return () => {
      removeEventListener('keydown', keyDown);
    };
  }, [power, topKey]);

  // ---- messages go away by themselves ----
  useEffect(() => {
    if (!note) return;
    const timer = setTimeout(() => {
      dispatch({ type: 'dismiss' });
    }, 7000);
    return () => {
      clearTimeout(timer);
    };
  }, [note]);

  const cards = useMemo((): readonly BoardCard[] => {
    const acting = team.slots.filter((s) => !team.held.includes(s.unitId));
    const found = team.slots.flatMap((slot) => {
      const unit = byId.get(slot.unitId);
      if (!unit) return [];
      return {
        id: unit.id,
        row: slot.row,
        col: slot.col,
        turn: acting.indexOf(slot) + 1,
        picture: unit.portrait,
        name: unit.character,
        initials: initials(unit.costume),
        colour: colours[unit.attributes?.element ?? 'steel'] ?? '',
      };
    });
    return found.length > 0 ? found : NO_CARDS;
  }, [team, byId, colours]);

  const started = useCallback(() => {
    sessionStorage.setItem(STARTED, 'yes');
    setPower('on');
  }, []);
  const switchOn = useCallback(() => {
    setInstant(false);
    play('start');
    setPower('starting');
  }, []);
  const shutDown = (what: 'off' | 'restart') => {
    setMenu(false);
    setInstant(false);
    play('close');
    setPower('off');
    if (what === 'restart') setTimeout(switchOn, 900);
  };

  const value: Teamdex = useMemo(
    () => ({ state, save, dispatch, units, byId, characters, status, open }),
    [state, save, units, byId, characters, status, open],
  );
  const bootLines = [
    `Characters: ${characters.length}`,
    `Costumes: ${units.length}`,
    `Pictures: ${pictures.portrait.length > 0 ? 'ready' : 'not found'}`,
    `Owned: ${Object.keys(save.owned).length}`,
    `Open team: ${team.name}`,
  ];
  const calm = still || save.desk.scene === 'calm';
  const fix = note?.fix;
  const contextItems: readonly (readonly [string, Sign, () => void])[] = [
    [
      'Open teams',
      'teams',
      () => {
        open('/teams');
      },
    ],
    [
      'Meta teams',
      'lineups',
      () => {
        open('/lineups');
      },
    ],
    [
      theme === 'dark' ? 'Switch to a white build' : 'Switch to a black build',
      'desk',
      () => {
        dispatch({ type: 'set', part: { theme: theme === 'dark' ? 'light' : 'dark' } });
      },
    ],
    [
      'Settings',
      'settings',
      () => {
        open('/settings');
      },
    ],
    [
      'Shut down',
      'power',
      () => {
        shutDown('off');
      },
    ],
  ];

  return (
    <TeamdexContext value={value}>
      <h1 className="unseen">teamdex</h1>
      <div
        className={phone ? 'desk phone' : 'desk'}
        onContextMenu={(e) => {
          // Windows and the taskbar keep the browser's own menu, for copying text and links.
          if (power !== 'on' || (e.target as Element).closest('.window, .taskbar, .start')) return;
          e.preventDefault();
          setContext({ x: Math.min(e.clientX, innerWidth - 236), y: Math.min(e.clientY, innerHeight - 270) });
        }}
      >
        {save.desk.scene !== 'off' && colours.accent !== undefined && (
          <Wallpaper
            team={cards}
            accent={colours.accent}
            dark={theme === 'dark'}
            calm={calm}
            busy={top !== undefined}
            power={power !== 'off'}
            instant={instant || still}
            covered={top !== undefined && (phone || top.place === 'full')}
            onPick={(id) => {
              const unit = id === null ? undefined : byId.get(id);
              if (unit) open(`/characters/${unit.slug}?costume=${unit.id}`);
            }}
          />
        )}
        {power === 'on' && (
          <>
            <div className="surface">
              <nav className="icons" aria-label="Desktop">
                {APPS.filter((a) => phone || a.pinned).map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => {
                      open(`/${a.id}`);
                    }}
                  >
                    <span className="app-tile" data-app={a.id}>
                      <Icon sign={a.id} />
                    </span>
                    <span>{a.name}</span>
                  </button>
                ))}
              </nav>
              <Widgets />
            </div>

            <main className="windows">
              {snap && <div className={`snap ${snap}`} aria-hidden="true" />}
              {[...list]
                // A steady order keeps every window's scroll place when another one comes up.
                .sort((a, b) => a.key.localeCompare(b.key))
                .map((w) => {
                  const app = resolve(w.to, { characters, save });
                  if (!app) return null;
                  const { View } = app;
                  return (
                    <div key={w.key} className="layer" style={{ zIndex: list.indexOf(w) + 1 }}>
                      <Window
                        window={w}
                        title={app.title}
                        sign={app.sign}
                        isTop={w === top}
                        desk={desk}
                        phone={phone}
                        dispatch={dispatch}
                        open={open}
                        onSnap={setSnap}
                      >
                        <Safe>
                          <Suspense fallback={<p className="app muted">Loading</p>}>
                            <View />
                          </Suspense>
                        </Safe>
                      </Window>
                    </div>
                  );
                })}
            </main>

            {note && (
              <div className="toast" role="status">
                <span>{note.text}</span>
                {fix && (
                  <button
                    type="button"
                    onClick={() => {
                      dispatch({ type: 'place', unitId: fix.unitId, tile: fix.tile });
                    }}
                  >
                    {fix.label}
                  </button>
                )}
                <button
                  type="button"
                  className="quiet"
                  aria-label="Close message"
                  onClick={() => {
                    dispatch({ type: 'dismiss' });
                  }}
                >
                  <Icon sign="close" />
                </button>
              </div>
            )}

            {(menu || context) && (
              <div
                className="outside"
                onPointerDown={() => {
                  setMenu(false);
                  setContext(null);
                }}
              />
            )}
            {context && (
              <ul className="context" role="menu" style={{ left: context.x, top: context.y }}>
                {contextItems.map(([name, sign, run]) => (
                  <li key={name} role="none">
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setContext(null);
                        run();
                      }}
                    >
                      <Icon sign={sign} /> {name}
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {menu && (
              <Start
                onClose={() => {
                  setMenu(false);
                }}
                onPower={shutDown}
              />
            )}

            <footer className="taskbar" aria-label="Taskbar">
              <button
                type="button"
                className="start-button"
                aria-label="Start"
                aria-expanded={menu}
                title="Start (Ctrl+K)"
                onClick={() => {
                  play('tick');
                  setMenu(!menu);
                }}
              >
                <Mark />
              </button>
              <button
                type="button"
                className="search-button"
                onClick={() => {
                  setMenu(true);
                }}
              >
                <Icon sign="search" /> <span>Search</span> <kbd>Ctrl K</kbd>
              </button>
              <ul className="running">
                {list
                  .toSorted((a, b) => a.key.localeCompare(b.key))
                  .map((w) => {
                    const app = resolve(w.to, { characters, save });
                    if (!app) return null;
                    const { pathname, searchParams } = new URL(w.to, location.origin);
                    const person = characters.find((c) => `/characters/${c.slug}` === pathname);
                    const face = byId.get(searchParams.get('costume') ?? '') ?? person?.costumes[0];
                    return (
                      <li key={w.key}>
                        <button
                          type="button"
                          aria-pressed={w === top}
                          title={app.title}
                          onClick={() => {
                            play('tick');
                            dispatch({
                              type: 'windows',
                              change: (x) => (w === top ? windows.hide(x, w.key) : windows.focus(x, w.key)),
                            });
                          }}
                        >
                          {person && face ? <Portrait unit={face} className="tiny" /> : <Icon sign={app.sign} />}
                          <span>{app.title}</span>
                        </button>
                      </li>
                    );
                  })}
              </ul>
              <span className={status === 'failed' ? 'status bad' : 'status'} role="status">
                {STATUS[status]}
              </span>
              <button
                type="button"
                className="tray"
                aria-label={save.desk.volume > 0 ? 'Sound off' : 'Sound on'}
                title={save.desk.volume > 0 ? 'Sound off' : 'Sound on'}
                onClick={() => {
                  dispatch({ type: 'desk', part: { volume: save.desk.volume > 0 ? 0 : 60 } });
                }}
              >
                <Icon sign={save.desk.volume > 0 ? 'sound' : 'mute'} />
              </button>
              <Clock
                clock24={save.desk.clock24}
                onOpen={() => {
                  open('/today');
                }}
              />
            </footer>
          </>
        )}
        {power !== 'on' && <Boot power={power} lines={bootLines} onStart={switchOn} onDone={started} />}
      </div>
    </TeamdexContext>
  );
}
