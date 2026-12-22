import { brownDust2 as pack } from '@teamdex/game-brown-dust-2';
import { useEffect, useLayoutEffect, useMemo, useReducer, useRef, useState, useSyncExternalStore } from 'react';
import { flushSync } from 'react-dom';
import { sendSave } from './api.ts';
import { Board, type BoardEvents } from './board/board.ts';
import type { View } from './board/stage.ts';
import type { Save } from './save.ts';
import { Saver, type SaveStatus } from './saver.ts';
import { createReducer, currentTeam, initialState } from './state.ts';
import { place } from './team-rules.ts';
import { BoardArea } from './ui/BoardArea.tsx';
import { Panel } from './ui/Panel.tsx';
import { TeamBar } from './ui/TeamBar.tsx';
import { Tray } from './ui/Tray.tsx';
import type { AppUnit } from './units.ts';

const darkSystem = matchMedia('(prefers-color-scheme: dark)');
const watchSystem = (changed: () => void) => {
  darkSystem.addEventListener('change', changed);
  return () => {
    darkSystem.removeEventListener('change', changed);
  };
};

const STATUS: Readonly<Record<SaveStatus, string>> = {
  saved: 'Saved',
  saving: 'Saving',
  failed: 'Not saved. Is teamdex still running?',
};

interface Props {
  readonly save: Save;
  readonly units: readonly AppUnit[];
  /** Units in the save that no longer exist. */
  readonly lost: readonly string[];
}

export function App({ save, units, lost }: Props) {
  const byId = useMemo(() => new Map(units.map((u) => [u.id, u])), [units]);
  const reducer = useMemo(() => createReducer(pack, byId), [byId]);
  const [state, dispatch] = useReducer(reducer, null, () => ({
    ...initialState(save),
    note: lost.length > 0 ? { text: `Left out, because nobody knows them any more: ${lost.join(', ')}.` } : null,
  }));
  const [board] = useState(() => Board.create());
  const [view, setView] = useState<View>('desk');
  const [dragging, setDragging] = useState<string | null>(null);
  const [status, setStatus] = useState<SaveStatus>('saved');
  const [saver] = useState(() => new Saver(sendSave, setStatus));
  const firstSave = useRef(state.save);

  const systemDark = useSyncExternalStore(watchSystem, () => darkSystem.matches);
  const theme = state.save.theme ?? (systemDark ? 'dark' : 'light');
  const team = currentTeam(state.save);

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

  useLayoutEffect(() => {
    const events: BoardEvents = {
      // The board needs the new team before it sends the dropped piece to its place.
      place: (unitId, tile) => {
        flushSync(() => {
          dispatch({ type: 'place', unitId, tile });
        });
      },
      takeOff: (unitId) => {
        flushSync(() => {
          dispatch({ type: 'take-off', unitId });
        });
      },
      select: (unitId) => {
        dispatch({ type: 'select', unitId });
      },
      canPlace: (unitId, tile) => place(pack, byId, team, unitId, tile).ok,
      dragging: (unitId) => {
        setDragging(unitId);
        if (unitId !== null) dispatch({ type: 'dismiss' });
      },
    };
    board?.update({ team, units: byId, carry: state.carry, raised: state.raised, view, theme }, events);
  }, [board, byId, state.carry, state.raised, team, theme, view]);

  useEffect(() => {
    const keyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !board?.cancelDrag()) dispatch({ type: 'dismiss' });
      const typing = e.target instanceof HTMLInputElement;
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key === 'z' && !typing) {
        e.preventDefault();
        dispatch({ type: 'undo' });
      }
    };
    addEventListener('keydown', keyDown);
    return () => {
      removeEventListener('keydown', keyDown);
    };
  }, [board]);

  const other = theme === 'dark' ? 'light' : 'dark';
  return (
    <div className={`app${dragging === null ? '' : ' dragging'}`}>
      <header className="top">
        <h1 className="brand">
          <svg viewBox="0 0 24 26" aria-hidden="true">
            <path
              className="body"
              d="M12 1c5 0 8 3.500 8 8 0 3-1.200 5-2.600 6.500L18 21h4v4H2v-4h4l.6-5.500C5.200 14 4 12 4 9c0-4.500 3-8 8-8z"
            />
            <circle className="dot" cx="12" cy="9" r="4" />
          </svg>
          teamdex
        </h1>
        <span className="game">{pack.name}</span>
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
      <main>
        <section className="stage" aria-label="Team mat">
          <div className="head">
            <TeamBar key={team.id} teams={state.save.teams} team={team} dispatch={dispatch} />
            {board && (
              <div className="seg" role="group" aria-label="View">
                {(['desk', 'top'] as const).map((option) => (
                  <button
                    key={option}
                    type="button"
                    aria-pressed={view === option}
                    onClick={() => {
                      setView(option);
                    }}
                  >
                    {option === 'desk' ? 'Desk' : 'Flat'}
                  </button>
                ))}
              </div>
            )}
            <button
              type="button"
              className="btn"
              disabled={state.past.length === 0}
              onClick={() => {
                dispatch({ type: 'undo' });
              }}
            >
              Undo
            </button>
          </div>
          <BoardArea
            board={board}
            team={team}
            units={byId}
            carry={state.carry}
            dragging={dragging}
            flat={view === 'top'}
            note={state.note}
            dispatch={dispatch}
          />
        </section>
        <Tray
          board={board}
          units={units}
          owned={state.save.owned}
          team={team}
          carry={state.carry}
          dispatch={dispatch}
        />
        <Panel state={state} team={team} units={byId} dispatch={dispatch} />
      </main>
    </div>
  );
}
