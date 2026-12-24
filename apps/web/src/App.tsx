import { brownDust2 as pack } from '@teamdex/game-brown-dust-2';
import {
  Activity,
  Component,
  Suspense,
  useCallback,
  useDeferredValue,
  useEffect,
  useLayoutEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
  memo,
  type ComponentType,
  type ReactNode,
} from 'react';
import { sendSave } from './api.ts';
import { TeamdexContext, type Teamdex } from './context.ts';
import { APPS, resolve } from './desk/apps.tsx';
import { Booklet, isPage } from './desk/Booklet.tsx';
import { Home } from './desk/Home.tsx';
import { Icon, Mark } from './desk/icons.tsx';
import { play, setVolume } from './desk/sound.ts';
import { Menu, type MenuAt } from './desk/Menu.tsx';
import { costumeMenu, teamMenu } from './desk/menus.ts';
import { Start } from './desk/Start.tsx';
import { useDarkSystem, useDeskSize, useMinute, useStillness } from './desk/useDesk.ts';
import { Window } from './desk/Window.tsx';
import * as windows from './desk/windows.ts';
import { inside, isWeb, outside } from './edition.ts';
import { leadOf } from './lead.ts';
import { NEWS } from './news.ts';
import type { Save, SavedWindow, Start as StartData } from './save.ts';
import { Saver, type SaveStatus } from './saver.ts';
import { createReducer, currentTeam, initialState, onlyWindowsMoved, type State } from './state.ts';
import { Portrait } from './ui/Picture.tsx';
import { buildCharacters, withLevels, type Unit } from './units.ts';

const STATUS: Readonly<Record<SaveStatus, string>> = {
  saved: 'Saved',
  saving: 'Saving',
  failed: isWeb ? 'Not saved. Is this browser out of room?' : 'Not saved. Is teamdex still running?',
};

interface Props {
  readonly save: Save;
  readonly units: readonly Unit[];
  readonly pictures: StartData['pictures'];
  /** Units in the save that no longer exist. */
  readonly lost: readonly string[];
}

const solidSystem = () => matchMedia('(prefers-reduced-transparency: reduce)').matches;

/** An app draws again when what it reads has changed, not whenever the desktop does. */
const Content = memo(({ View }: { readonly View: ComponentType }) => <View />);
Content.displayName = 'Content';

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

export function App({ save: firstSave, units: all, pictures, lost }: Props) {
  // The rules for a team do not depend on levels, so the reducer never has to change.
  const [reducer] = useState(() => createReducer(pack, new Map(all.map((u) => [u.id, u]))));
  const [firstCharacters] = useState(() => buildCharacters(all, pictures));
  const { desk, phone } = useDeskSize();
  const [state, dispatch] = useReducer(reducer, null, (): State => {
    // A link straight to a page opens that window on top of whatever was open before.
    const to = inside(location.pathname) + location.search;
    const opened = to === '/' ? null : resolve(to, { characters: firstCharacters, save: firstSave });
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
          ? `There is nothing at ${inside(location.pathname)}.`
          : null;
    return { ...initialState(start), note: text === null ? null : { text } };
  });
  const { save, note } = state;
  const { owned, potentials } = save;
  const { levels } = save.desk;
  // eslint-disable-next-line react-hooks/exhaustive-deps -- only these parts of the save change a level
  const units = useMemo(() => withLevels(all, save), [all, owned, potentials, levels]);
  const byId = useMemo(() => new Map(units.map((u) => [u.id, u])), [units]);
  const characters = useMemo(() => buildCharacters(units, pictures), [units, pictures]);
  const [status, setStatus] = useState<SaveStatus>('saved');
  const [saver] = useState(() => new Saver(sendSave, setStatus, isWeb ? 0 : undefined));
  const [saved] = useState(save);
  const still = useStillness();
  const systemDark = useDarkSystem();
  const [on, setOn] = useState(true);
  const [menu, setMenu] = useState(false);
  const [context, setContext] = useState<MenuAt | null>(null);
  /** The open booklet, and the window it belongs to. null is the home screen. */
  const [book, setBook] = useState<{ readonly at: string | null; readonly to: string } | null>(() => {
    // After an update, once. On a phone it would cover what he came for, so it waits for the home screen.
    const at = windows.topWindow(state.save.desk.windows)?.key ?? null;
    return firstSave.desk.seen === NEWS.id || (phone && at !== null) ? null : { at, to: '/guide/new' };
  });
  const [snap, setSnap] = useState<'full' | 'left' | 'right' | null>(null);

  const { labels, glass = !solidSystem() } = save.desk;
  const theme = labels === 'ink' || (labels === 'system' && systemDark) ? 'dark' : 'light';
  const team = currentTeam(save);
  // The room takes its colour from the cartridge, and the cartridge from whoever the team works for.
  const element = leadOf(team, byId)?.attributes?.element;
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
    // A phone often closes a page without a word, so what is not saved yet goes out as soon as the page is out of sight.
    const hide = () => {
      if (document.visibilityState === 'hidden') leave();
    };
    addEventListener('pagehide', leave);
    document.addEventListener('visibilitychange', hide);
    return () => {
      document.removeEventListener('visibilitychange', hide);
      removeEventListener('pagehide', leave);
    };
  }, [saver]);

  const isNews = book?.to === '/guide/new';
  useEffect(() => {
    if (isNews) dispatch({ type: 'desk', part: { seen: NEWS.id } });
  }, [isNews]);

  // ---- look and sound ----
  const [colours, setColours] = useState<Readonly<Record<string, string>>>({});
  useLayoutEffect(() => {
    const { dataset } = document.documentElement;
    dataset.theme = theme;
    dataset.accent = accent;
    dataset.glass = glass ? 'on' : 'off';
    const style = getComputedStyle(document.documentElement);
    const read = (name: string) => [name, style.getPropertyValue(`--shell-${name}`).trim()] as const;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the colours live in the stylesheet; only the page knows them
    setColours(Object.fromEntries(['fire', 'water', 'wind', 'light', 'dark', 'steel'].map(read)));
  }, [theme, accent, glass]);
  useEffect(() => {
    setVolume(save.desk.volume);
  }, [save.desk.volume]);

  // ---- windows and the address bar ----
  const { spots } = save.desk;
  const open = useCallback(
    (to: string) => {
      const opened = resolve(to, { characters, save });
      if (!opened) {
        dispatch({ type: 'say', text: `There is nothing at ${to}.` });
        return;
      }
      play('open');
      dispatch({
        type: 'windows',
        change: (w) => windows.open(w, to, opened.size, desk, spots?.[windows.appOf(windows.keyOf(to))]),
      });
    },
    [characters, save, desk, spots],
  );
  const showNow = (to: string) => {
    if (!isPage(to)) {
      open(to);
      return;
    }
    if (!resolve(to, { characters, save })) {
      dispatch({ type: 'say', text: `There is nothing at ${to}.` });
      return;
    }
    play('open');
    setBook({ at: top?.key ?? null, to });
  };
  const openNow = useRef(open);
  const show = useRef(showNow);
  useEffect(() => {
    openNow.current = open;
    show.current = showNow;
  });
  // The same function for good, so handing it on redraws nothing.
  const openAnything = useCallback((to: string) => {
    // A moment later, so what was only just made can be opened too.
    setTimeout(() => {
      show.current(to);
    });
  }, []);
  const address = top?.to ?? '/';
  useEffect(() => {
    const now = inside(location.pathname);
    if (now + location.search === address) return;
    if (windows.keyOf(now) === windows.keyOf(address)) history.replaceState(null, '', outside(address));
    else history.pushState(null, '', outside(address));
  }, [address]);
  useEffect(() => {
    const back = () => {
      const now = inside(location.pathname);
      if (now === '/') dispatch({ type: 'windows', change: windows.hideAll });
      else openNow.current(now + location.search);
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
    if (!on) return;
    const keyDown = (e: KeyboardEvent) => {
      const typing = e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement;
      const command = e.ctrlKey || e.metaKey;
      if (command && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setMenu((m) => !m);
      } else if (e.key === 'Escape') {
        // One thing at a time: a menu first, then the booklet.
        if (!document.querySelector('.start, .context')) setBook(null);
        setMenu(false);
        setContext(null);
        dispatch({ type: 'dismiss' });
      } else if (command && !e.shiftKey && e.key.toLowerCase() === 'z' && !typing) {
        e.preventDefault();
        dispatch({ type: 'undo' });
      } else if (e.altKey && e.key.toLowerCase() === 'w' && topKey !== undefined) {
        e.preventDefault();
        dispatch({ type: 'windows', change: (w) => windows.close(w, topKey) });
      } else if (e.altKey && e.code === 'Backquote') {
        e.preventDefault();
        dispatch({ type: 'windows', change: windows.cycle });
      } else if (e.altKey && /^Digit[1-9]$/.test(e.code)) {
        e.preventDefault();
        document.querySelectorAll<HTMLElement>('.console .key')[Number(e.code.slice(5)) - 1]?.click();
      } else if (e.key === '/' && !typing && !command) {
        e.preventDefault();
        const field = document.querySelector<HTMLInputElement>('.window.top input[type=search]');
        if (field) field.select();
        else setMenu(true);
      } else if (e.key === '?' && !typing) {
        openNow.current('/guide?page=keys');
      } else if (e.altKey && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        dispatch({ type: 'windows', change: windows.hideAll });
      }
    };
    addEventListener('keydown', keyDown);
    return () => {
      removeEventListener('keydown', keyDown);
    };
  }, [on, topKey]);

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

  const slot = useRef<HTMLDivElement>(null);
  const turnOn = useCallback(() => {
    play('start');
    setOn(true);
  }, []);
  useEffect(() => {
    if (on) return;
    addEventListener('keydown', turnOn);
    return () => {
      removeEventListener('keydown', turnOn);
    };
  }, [on, turnOn]);
  const shutDown = (what: 'off' | 'restart') => {
    setMenu(false);
    play('close');
    dispatch({ type: 'windows', change: windows.hideAll });
    setOn(false);
    if (what === 'restart') setTimeout(turnOn, 900);
  };

  const [seen, setSeen] = useState(state);
  const shared = onlyWindowsMoved(seen, state) ? seen : state;
  if (shared !== seen) setSeen(shared);
  const value: Teamdex = useMemo(
    () => ({ state: shared, save: shared.save, dispatch, units, byId, characters, status, open: openAnything }),
    [shared, units, byId, characters, status, openAnything],
  );
  // Only the window on top has to keep up with every key. The rest follows as soon as there is time.
  const later = useDeferredValue(value);
  const calm = still || save.desk.scene === 'calm';
  const fix = note?.fix;
  const tools = { save, dispatch, open: openAnything, byId };
  const page = book ? resolve(book.to, { characters, save }) : null;
  const turnBook = useCallback((to: string) => {
    setBook((b) => b && { ...b, to });
  }, []);
  const booklet = book && page && (
    <Booklet
      to={book.to}
      page={page}
      open={openAnything}
      onTurn={turnBook}
      onClose={() => {
        play('close');
        setBook(null);
      }}
      onPopOut={() => {
        setBook(null);
        open(book.to);
      }}
    />
  );
  const isAtHome = book?.at === null && !top;
  const pins = save.desk.pins ?? APPS.filter((a) => a.pinned).map((a) => a.id);
  const pinned = pins.flatMap((id) => APPS.find((a) => a.id === id) ?? []);
  const change = (what: (w: windows.Windows) => windows.Windows) => {
    dispatch({ type: 'windows', change: what });
  };
  /** For a key on the console, or an app in the list of all apps. */
  const appMenu = (key: string): Omit<MenuAt, 'x' | 'y'> => {
    const id = windows.appOf(key);
    const app = APPS.find((a) => a.id === id);
    const isOpen = list.some((w) => w.key === key);
    const isPinned = pins.includes(id);
    const show = (place: SavedWindow['place']) => () => {
      if (!isOpen) open(`/${key}`);
      change((w) => windows.put(w, key, place));
    };
    return {
      title: resolve(list.find((w) => w.key === key)?.to ?? `/${key}`, { characters, save })?.title ?? app?.name ?? key,
      items: [
        ...(phone
          ? []
          : ([
              { name: 'Fill the screen', sign: 'full', run: show('full') },
              { name: 'Left half', sign: 'back', run: show('left') },
              { name: 'Right half', sign: 'next', run: show('right') },
            ] as const)),
        ...(app
          ? [
              {
                name: isPinned ? 'Take off the bar' : 'Keep on the bar',
                sign: 'star',
                run: () => {
                  dispatch({ type: 'desk', part: { pins: isPinned ? pins.filter((p) => p !== id) : [...pins, id] } });
                },
              } as const,
            ]
          : []),
        ...(isOpen
          ? [
              {
                name: 'Close',
                sign: 'close',
                run: () => {
                  change((w) => windows.close(w, key));
                },
              } as const,
            ]
          : []),
      ],
    };
  };
  const deskMenu = (): Omit<MenuAt, 'x' | 'y'> => ({
    items: [
      {
        name: 'New team',
        sign: 'teams',
        run: () => {
          dispatch({ type: 'new-team', id: crypto.randomUUID() });
          open('/teams');
        },
      },
      {
        name: 'Meta teams',
        sign: 'lineups',
        run: () => {
          open('/lineups');
        },
      },
      {
        name: theme === 'dark' ? 'Light labels' : 'Dark labels',
        sign: 'desk',
        run: () => {
          dispatch({ type: 'desk', part: { labels: theme === 'dark' ? 'paper' : 'ink' } });
        },
      },
      ...(list.length > 0
        ? [
            {
              name: 'Close all windows',
              sign: 'close',
              run: () => {
                change(() => []);
              },
            } as const,
          ]
        : []),
      {
        name: 'Settings',
        sign: 'settings',
        run: () => {
          open('/settings');
        },
      },
      {
        name: 'Shut down',
        sign: 'power',
        run: () => {
          shutDown('off');
        },
      },
    ],
  });
  /** The menu for whatever is under the pointer, or null where the browser's own is of more use. */
  const menuFor = (target: Element): Omit<MenuAt, 'x' | 'y'> | null => {
    const about = (name: string) => target.closest<HTMLElement>(`[data-${name}]`)?.dataset[name];
    if (target.closest('input, textarea, select')) return null;
    const unit = byId.get(about('costume') ?? '');
    if (unit) return costumeMenu(unit, tools);
    const key = about('key');
    if (key !== undefined) return appMenu(key);
    const id = about('team');
    if (id !== undefined) return teamMenu(id, tools);
    return target.closest('.window, .console, .start') ? null : deskMenu();
  };

  const keys = useRef<HTMLElement>(null);
  useEffect(() => {
    keys.current?.querySelector('[aria-pressed="true"]')?.scrollIntoView({ inline: 'nearest', block: 'nearest' });
  }, [topKey]);

  // Characters, notes and apps that are not on the console get a place beside it while they are open.
  const guests = list.filter((w) => !pinned.some((a) => a.id === w.key)).toSorted((a, b) => a.key.localeCompare(b.key));
  const press = (key: string) => {
    play('tick');
    dispatch({
      type: 'windows',
      change: (x) => (key === top?.key ? windows.hide(x, key) : windows.focus(x, key)),
    });
  };

  return (
    <TeamdexContext value={value}>
      <h1 className="unseen">teamdex</h1>
      <div
        className={phone ? 'desk phone' : 'desk'}
        onContextMenu={(e) => {
          // Shift asks for the browser's own menu.
          const found = on && !e.shiftKey ? menuFor(e.target as Element) : null;
          if (!found) return;
          e.preventDefault();
          // The menu key has no pointer, so the menu opens on the thing itself.
          const box = (e.target as Element).getBoundingClientRect();
          const byKey = e.clientX === 0 && e.clientY === 0;
          setMenu(false);
          setContext({ ...found, x: byKey ? box.left : e.clientX, y: byKey ? box.bottom : e.clientY });
        }}
      >
        {colours.steel !== undefined && (
          <TeamdexContext value={top ? later : value}>
            <Home
              slot={slot}
              calm={calm}
              flat={save.desk.scene === 'off'}
              lit={on}
              seated={top !== undefined}
              covered={top !== undefined && (phone || top.place === 'full')}
              shells={colours}
            />
          </TeamdexContext>
        )}
        {on ? (
          <>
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
                        open={openAnything}
                        onSnap={setSnap}
                        booklet={book?.at === w.key ? booklet : null}
                        book={page && book?.at === w.key ? book.to : null}
                      >
                        <Safe>
                          <Suspense fallback={<p className="app muted">Loading</p>}>
                            <TeamdexContext value={w === top ? value : later}>
                              {/* A hidden window keeps what was typed in it, but stops working: no drawing, no timers. */}
                              <Activity mode={w.hidden ? 'hidden' : 'visible'}>
                                <Content View={View} />
                              </Activity>
                            </TeamdexContext>
                          </Suspense>
                        </Safe>
                      </Window>
                    </div>
                  );
                })}
            </main>

            {isAtHome && booklet && <div className="booklet-slot home-side">{booklet}</div>}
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
                {note.go && (
                  <button
                    type="button"
                    onClick={() => {
                      dispatch({ type: 'dismiss' });
                      if (note.go) open(note.go.to);
                    }}
                  >
                    {note.go.label}
                  </button>
                )}
                {note.undo && (
                  <button
                    type="button"
                    onClick={() => {
                      dispatch({ type: 'undo' });
                    }}
                  >
                    Undo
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
              <Menu
                menu={context}
                onClose={() => {
                  setContext(null);
                }}
              />
            )}
            {menu && (
              <Start
                onClose={() => {
                  setMenu(false);
                }}
                onPower={shutDown}
              />
            )}

            <footer className="console" aria-label="Console">
              <button
                type="button"
                className="start-button"
                aria-label="All apps"
                aria-expanded={menu}
                title="All apps (Ctrl K)"
                onClick={() => {
                  play('tick');
                  setMenu(!menu);
                }}
              >
                <Mark />
              </button>
              <nav aria-label="Apps" ref={keys}>
                {pinned.map((a) => {
                  const open_ = list.find((w) => w.key === a.id);
                  return (
                    <button
                      key={a.id}
                      type="button"
                      className="key"
                      data-key={a.id}
                      data-group={a.group}
                      onAuxClick={(e) => {
                        if (e.button === 1) change((w) => windows.close(w, a.id));
                      }}
                      aria-label={a.name}
                      aria-pressed={open_ !== undefined && open_ === top}
                      data-running={open_ !== undefined}
                      onClick={() => {
                        if (open_) press(a.id);
                        else open(`/${a.id}`);
                      }}
                    >
                      <Icon sign={a.id} />
                      <span className="tip">{a.name}</span>
                    </button>
                  );
                })}
                {guests.length > 0 && <i className="gap" aria-hidden="true" />}
                {guests.map((w) => {
                  const app = resolve(w.to, { characters, save });
                  if (!app) return null;
                  const { pathname, searchParams } = new URL(w.to, location.origin);
                  const person = characters.find((c) => `/characters/${c.slug}` === pathname);
                  const face = byId.get(searchParams.get('costume') ?? '') ?? person?.costumes[0];
                  return (
                    <button
                      key={w.key}
                      type="button"
                      className="key"
                      data-key={w.key}
                      onAuxClick={(e) => {
                        if (e.button === 1) change((x) => windows.close(x, w.key));
                      }}
                      aria-label={app.title}
                      aria-pressed={w === top}
                      data-running
                      data-group={APPS.find((a) => a.id === w.key.split('/')[0])?.group}
                      onClick={() => {
                        press(w.key);
                      }}
                    >
                      {person && face ? <Portrait unit={face} /> : <Icon sign={app.sign} />}
                      <span className="tip">{app.title}</span>
                    </button>
                  );
                })}
              </nav>
              <div className="slot" ref={slot}>
                <i className={top ? 'led lit' : 'led'} aria-hidden="true" />
                <span>{team.name}</span>
              </div>
              <div className="system">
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
              </div>
            </footer>
          </>
        ) : (
          <button type="button" className="asleep" onClick={turnOn} autoFocus>
            <i className="led" aria-hidden="true" />
            Press any key to start
          </button>
        )}
      </div>
    </TeamdexContext>
  );
}
