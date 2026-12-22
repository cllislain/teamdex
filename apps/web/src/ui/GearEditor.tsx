import { GEAR_GRADES, GEAR_SLOTS, GEAR_STATS, MAX_GEAR_LEVEL, REFINE_RANKS } from '@teamdex/game-brown-dust-2';
import type { Dispatch } from 'react';
import type { GearPiece, Save } from '../save.ts';
import type { Action } from '../state.ts';
import type { Character } from '../units.ts';

const EMPTY: GearPiece = { grade: 'UR', level: MAX_GEAR_LEVEL, main: null, subs: [null, null, null] };
const LEVEL_NAMES = Array.from({ length: MAX_GEAR_LEVEL + 1 }, (_, level) => `+${level}`);

interface PickProps<T extends string> {
  readonly label: string;
  readonly value: T | null;
  readonly options: readonly T[];
  /** What "nothing" is called. Without it, something is always chosen. */
  readonly none?: string;
  readonly onPick: (value: T | null) => void;
}

function Pick<T extends string>({ label, value, options, none, onPick }: PickProps<T>) {
  return (
    <select
      aria-label={label}
      value={value ?? ''}
      onChange={(e) => {
        onPick(options.find((o) => o === e.target.value) ?? null);
      }}
    >
      {none !== undefined && <option value="">{none}</option>}
      {options.map((option) => (
        <option key={option}>{option}</option>
      ))}
    </select>
  );
}

interface PieceProps {
  readonly slot: string;
  readonly piece: GearPiece;
  readonly onChange: (piece: GearPiece) => void;
}

function PieceFields({ slot, piece, onChange }: PieceProps) {
  return (
    <>
      <td>
        <Pick
          label={`${slot} level`}
          value={LEVEL_NAMES[piece.level] ?? null}
          options={LEVEL_NAMES}
          onPick={(level) => {
            onChange({ ...piece, level: Number(level) });
          }}
        />
      </td>
      <td>
        <Pick
          label={`${slot} main stat`}
          value={piece.main}
          options={GEAR_STATS}
          none="Main stat"
          onPick={(main) => {
            onChange({ ...piece, main });
          }}
        />
      </td>
      <td className="subs">
        {piece.subs.map((sub, k) => {
          const set = (next: typeof sub) => {
            onChange({ ...piece, subs: piece.subs.map((old, n) => (n === k ? next : old)) });
          };
          return (
            <span key={k}>
              <Pick
                label={`${slot} refined stat ${k + 1}`}
                value={sub?.stat ?? null}
                options={GEAR_STATS}
                none={`Stat ${k + 1}`}
                onPick={(stat) => {
                  set(stat === null ? null : { stat, rank: sub?.rank ?? 'S' });
                }}
              />
              {sub && (
                <Pick
                  label={`${slot} refined stat ${k + 1} rank`}
                  value={sub.rank}
                  options={REFINE_RANKS}
                  onPick={(rank) => {
                    if (rank) set({ ...sub, rank });
                  }}
                />
              )}
            </span>
          );
        })}
      </td>
    </>
  );
}

interface Props {
  readonly character: Character;
  readonly gear: Save['gear'];
  readonly dispatch: Dispatch<Action>;
}

/** What the owner's character wears, slot by slot. */
export function GearEditor({ character, gear, dispatch }: Props) {
  const pieces = gear[character.slug] ?? [];
  const damage = character.attributes?.damage ?? 'physical';
  return (
    <div className="scroll-x">
      <table className="gear-table">
        <thead>
          <tr>
            {['Slot', 'Grade', 'Level', 'Main stat', 'Refined stats'].map((name) => (
              <th key={name} scope="col">
                {name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {GEAR_SLOTS.map((slot, i) => {
            const piece = pieces[i] ?? null;
            const set = (next: GearPiece | null) => {
              dispatch({ type: 'gear', slug: character.slug, slot: i, piece: next });
            };
            return (
              <tr key={slot.id}>
                <th scope="row">{slot.name}</th>
                <td>
                  <Pick
                    label={`${slot.name} grade`}
                    value={piece?.grade ?? null}
                    options={GEAR_GRADES}
                    none="None"
                    onPick={(grade) => {
                      set(grade === null ? null : { ...(piece ?? EMPTY), grade });
                    }}
                  />
                </td>
                {piece ? (
                  <PieceFields slot={slot.name} piece={piece} onChange={set} />
                ) : (
                  <td colSpan={3} className="muted">
                    Usual main stat: {slot.usual[damage]}
                  </td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
