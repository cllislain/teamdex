import { ELEMENTS, type Element } from '@teamdex/game-brown-dust-2';
import { useTeamdex } from '../context.ts';
import { NumberField } from './NumberField.tsx';

/** What the team fights, shared by the battle and damage apps. */
export function FoeEditor({ battle = false }: { battle?: boolean }) {
  const { save, dispatch } = useTeamdex();
  const { fight } = save;
  const set = (part: Partial<typeof fight>) => {
    dispatch({ type: 'set', part: { fight: { ...fight, ...part } } });
  };
  return (
    <div className="numbers">
      <label className="number">
        <span>Enemy element</span>
        <select
          value={fight.element ?? ''}
          onChange={(e) => {
            set({ element: (Object.keys(ELEMENTS) as Element[]).find((x) => x === e.target.value) ?? null });
          }}
        >
          <option value="">Neutral</option>
          {Object.entries(ELEMENTS).map(([id, { name }]) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </select>
      </label>
      <NumberField
        label="Enemy DEF"
        unit="%"
        value={fight.def}
        max={90}
        onChange={(def) => {
          set({ def });
        }}
      />
      <NumberField
        label="Enemy M.RES"
        unit="%"
        value={fight.mres}
        max={90}
        onChange={(mres) => {
          set({ mres });
        }}
      />
      <NumberField
        label="Enemies hit"
        value={fight.targets}
        min={1}
        max={12}
        onChange={(n) => {
          set({ targets: Math.round(n) });
        }}
      />
      {battle && (
        <>
          <label className="number">
            <span>Turns</span>
            <select
              value={fight.lastTurn}
              onChange={(e) => {
                set({ lastTurn: Number(e.target.value) });
              }}
            >
              {[1, 3, 5, 7, 9, 11, 13, 15, 17, 19].map((n) => (
                <option key={n} value={n}>
                  Up to {n}
                </option>
              ))}
            </select>
          </label>
          <NumberField
            label="SP each turn"
            value={fight.spPerTurn}
            max={20}
            onChange={(n) => {
              set({ spPerTurn: Math.round(n) });
            }}
          />
          <NumberField
            label="SP per basic hit"
            value={fight.spPerBasic}
            max={5}
            onChange={(n) => {
              set({ spPerBasic: Math.round(n) });
            }}
          />
        </>
      )}
    </div>
  );
}
