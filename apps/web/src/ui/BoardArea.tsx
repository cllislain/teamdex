import { useLayoutEffect, useRef, useState, type Dispatch, type KeyboardEvent } from 'react';
import type { Board } from '../board/board.ts';
import { COLS, ROW_NAMES, ROWS } from '../board/stage.ts';
import type { SavedTeam } from '../save.ts';
import type { Action, Note } from '../state.ts';
import { slotAt, type Tile } from '../team-rules.ts';
import type { AppUnit } from '../units.ts';
import { CloseIcon } from './icons.tsx';

const TILES: readonly Tile[] = Array.from({ length: ROWS * COLS }, (_, i) => ({
  row: Math.floor(i / COLS),
  col: i % COLS,
}));
const STEPS: Readonly<Record<string, readonly [number, number]>> = {
  ArrowUp: [-1, 0],
  ArrowDown: [1, 0],
  ArrowLeft: [0, -1],
  ArrowRight: [0, 1],
};
const clamp = (value: number, max: number) => Math.max(0, Math.min(max, value));

interface Props {
  /** null when this browser cannot show 3D. */
  readonly board: Board | null;
  readonly team: SavedTeam;
  readonly units: ReadonlyMap<string, AppUnit>;
  readonly carry: string | null;
  readonly dragging: string | null;
  readonly flat: boolean;
  readonly note: Note | null;
  readonly dispatch: Dispatch<Action>;
}

/** The mat, with a real button over every tile, so it also works by keyboard, by screen reader and without 3D. */
export function BoardArea({ board, team, units, carry, dragging, flat, note, dispatch }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const enemy = useRef<HTMLSpanElement>(null);
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const [reachable, setReachable] = useState(0);

  useLayoutEffect(() => {
    if (!board || !host.current) return;
    return board.attach(host.current, () => {
      const { x, y } = board.stage.enemySide();
      if (enemy.current) {
        enemy.current.style.transform = `translate(-50%, -100%) translate(${x}px, ${Math.max(20, y)}px)`;
      }
      TILES.forEach((tile, i) => {
        const button = buttons.current[i];
        if (!button) return;
        const box = board.stage.tileBox(tile);
        button.style.left = `${box.left}px`;
        button.style.top = `${box.top}px`;
        button.style.width = `${box.width}px`;
        button.style.height = `${box.height}px`;
      });
    });
  }, [board]);

  const acting = team.slots.filter((s) => !team.held.includes(s.unitId));

  function press(tile: Tile) {
    const there = slotAt(team, tile);
    if (carry !== null) dispatch({ type: 'place', unitId: carry, tile });
    else if (there) dispatch({ type: 'pick-up', unitId: there.unitId });
  }
  function reach(tile: Tile, i: number) {
    setReachable(i);
    const there = slotAt(team, tile);
    if (carry !== null) board?.preview(carry, tile);
    else if (there) dispatch({ type: 'select', unitId: there.unitId });
  }
  function keyDown(e: KeyboardEvent, tile: Tile) {
    const step = STEPS[e.key];
    if (step) {
      e.preventDefault();
      const row = clamp(tile.row + step[0], ROWS - 1);
      const col = clamp(tile.col + step[1], COLS - 1);
      buttons.current[row * COLS + col]?.focus();
      return;
    }
    const there = slotAt(team, tile);
    if (there && (e.key === 'Delete' || e.key === 'Backspace')) {
      e.preventDefault();
      dispatch({ type: 'take-off', unitId: there.unitId });
    }
  }

  const carried = carry === null ? null : units.get(carry);
  const text = note?.text ?? (carried ? `Pick a tile for ${carried.character}.` : null);
  const fix = note?.fix;

  return (
    <>
      <div ref={host} className={`mat${flat ? ' flat' : ''}${board ? '' : ' no3d'}`}>
        <span ref={enemy} className="enemy">
          Enemy side
        </span>
        <div className="tiles" role="group" aria-label={`Battlefield, ${ROWS} rows by ${COLS} columns`}>
          {TILES.map((tile, i) => {
            const slot = slotAt(team, tile);
            const unit = slot && units.get(slot.unitId);
            const turn = slot ? acting.indexOf(slot) + 1 : 0;
            const where = `${ROW_NAMES[tile.row] ?? ''} row, column ${tile.col + 1}`;
            const who = unit ? `${unit.name}, ${turn > 0 ? `acts ${turn}` : 'waits until turn 3'}` : 'empty';
            return (
              <button
                key={`${tile.row}-${tile.col}`}
                ref={(node) => {
                  buttons.current[i] = node;
                }}
                type="button"
                className="tile"
                tabIndex={i === reachable ? 0 : -1}
                aria-label={`${where}: ${who}`}
                aria-pressed={carry !== null && carry === unit?.id}
                onClick={() => {
                  press(tile);
                }}
                onFocus={() => {
                  reach(tile, i);
                }}
                onKeyDown={(e) => {
                  keyDown(e, tile);
                }}
              >
                {unit && dragging !== unit.id && (
                  <span className="tag">
                    {turn > 0 && <b>{turn}</b>}
                    <span className={turn > 0 ? 'costume' : 'costume waits'}>
                      {!board ? unit.character : turn > 0 ? unit.costume : 'Turn 3'}
                    </span>
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
      <div className="note-place" role="status">
        {text !== null && (
          <div className="note">
            <span>{text}</span>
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
              aria-label="Close"
              onClick={() => {
                dispatch({ type: 'dismiss' });
              }}
            >
              <CloseIcon />
            </button>
          </div>
        )}
      </div>
    </>
  );
}
