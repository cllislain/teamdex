import { findMode } from '@teamdex/core';
import { brownDust2 as pack } from '@teamdex/game-brown-dust-2';
import type { Dispatch } from 'react';
import type { SavedTeam } from '../save.ts';
import type { Action } from '../state.ts';
import { slotAt, type Tile } from '../team-rules.ts';
import type { Unit } from '../units.ts';
import { Portrait } from './Picture.tsx';
import type { Drag } from './useDrag.ts';

interface Props {
  readonly team: SavedTeam;
  readonly units: ReadonlyMap<string, Unit>;
  readonly carry: string | null;
  readonly drag: Drag;
  readonly dispatch: Dispatch<Action>;
}

function rowName(row: number, rows: number): string {
  if (row === 0) return 'Front';
  if (row === rows - 1) return 'Back';
  return rows === 3 ? 'Middle' : String(row + 1);
}

/** The battlefield, one button per tile. */
export function BoardView({ team, units, carry, drag, dispatch }: Props) {
  const { rows, cols } = findMode(pack, team.modeId)?.battlefield ?? { rows: 3, cols: 4 };
  const acting = team.slots.filter((s) => !team.held.includes(s.unitId));

  const spot = (tile: Tile) => {
    const slot = slotAt(team, tile);
    const unit = slot && units.get(slot.unitId);
    const turn = slot ? acting.indexOf(slot) + 1 : 0;
    const who = unit ? `${unit.name}, ${turn > 0 ? `acts ${turn}` : 'waits until turn 3'}` : 'empty';
    const isOver = drag.over?.row === tile.row && drag.over.col === tile.col;
    const marks = [
      'spot',
      isOver ? 'over' : '',
      unit && turn === 0 ? 'waits' : '',
      unit?.id === drag.dragging ? 'lifted' : '',
    ];
    return (
      <button
        key={`${tile.row},${tile.col}`}
        type="button"
        data-tile={`${tile.row},${tile.col}`}
        data-costume={unit?.id}
        className={marks.filter(Boolean).join(' ')}
        aria-label={`${rowName(tile.row, rows)} row, column ${tile.col + 1}: ${who}`}
        aria-pressed={carry === (unit?.id ?? '')}
        onPointerDown={(e) => {
          if (unit) drag.start(e, unit.id);
        }}
        onClick={() => {
          if (carry !== null) dispatch({ type: 'place', unitId: carry, tile });
          else if (unit) dispatch({ type: 'pick-up', unitId: unit.id });
        }}
        onKeyDown={(e) => {
          if (unit && (e.key === 'Delete' || e.key === 'Backspace')) dispatch({ type: 'take-off', unitId: unit.id });
        }}
      >
        {unit && (
          <>
            <Portrait unit={unit} />
            {turn > 0 && <b>{turn}</b>}
            <span>{unit.character}</span>
          </>
        )}
      </button>
    );
  };

  return (
    <div
      className="board"
      style={{ gridTemplateColumns: `auto repeat(${cols}, minmax(0, 1fr))` }}
      role="group"
      aria-label="Battlefield"
    >
      <span className="enemy">Enemy side</span>
      {Array.from({ length: rows }, (_, row) => [
        <span key={row} className="row-name">
          {rowName(row, rows)}
        </span>,
        ...Array.from({ length: cols }, (__, col) => spot({ row, col })),
      ])}
    </div>
  );
}
