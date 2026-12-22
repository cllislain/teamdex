import { useState } from 'react';
import { useTeamdex } from '../context.ts';
import { Portrait } from '../ui/Picture.tsx';

/** Deleted teams, until the bin is emptied. */
export function Bin() {
  const { save, byId, dispatch } = useTeamdex();
  const [sure, setSure] = useState(false);
  if (save.bin.length === 0) return <p className="app muted">The bin is empty. Teams you delete wait here.</p>;
  return (
    <div className="app">
      <ul className="list-rows">
        {save.bin.map((t) => (
          <li key={t.id}>
            <span>{t.name}</span>
            <span className="chips">
              {t.slots.map((s) => {
                const unit = byId.get(s.unitId);
                return unit && <Portrait key={s.unitId} unit={unit} className="tiny" />;
              })}
            </span>
            <button
              type="button"
              onClick={() => {
                dispatch({ type: 'restore-team', id: t.id });
              }}
            >
              Restore
            </button>
          </li>
        ))}
      </ul>
      <button
        type="button"
        onClick={() => {
          if (sure) dispatch({ type: 'set', part: { bin: [] } });
          setSure(!sure);
        }}
        onBlur={() => {
          setSure(false);
        }}
      >
        {sure ? 'Really delete them all for good' : 'Empty the bin'}
      </button>
    </div>
  );
}
