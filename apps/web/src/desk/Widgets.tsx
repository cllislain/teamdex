import { brownDust2 as pack } from '@teamdex/game-brown-dust-2';
import { useTeamdex } from '../context.ts';
import { gameDay, inWords, isDone, untilReset } from '../days.ts';
import { currentTeam } from '../state.ts';
import { turnOne } from '../team-rules.ts';
import { Meter } from '../ui/Meter.tsx';
import { Portrait } from '../ui/Picture.tsx';
import { spOf } from '../units.ts';
import { useMinute } from './useDesk.ts';

/** What the desktop shows beside the board: the open team, and today. */
export function Widgets() {
  const { save, byId, open } = useTeamdex();
  const team = currentTeam(save);
  const now = useMinute().getTime();
  const { resetHour } = save.desk;
  const today = gameDay(now, resetHour);
  const daily = save.tasks.filter((t) => t.every === 'day');
  const done = daily.filter((t) => isDone(t.done, t.every, today)).length;
  const sp = turnOne(pack, byId, team, (id) => {
    const unit = byId.get(id);
    return unit ? spOf(unit, save) : null;
  });
  return (
    <aside className="widgets" aria-label="Widgets">
      <button
        type="button"
        className="widget"
        onClick={() => {
          open('/teams');
        }}
      >
        <small>Open team</small>
        <strong>{team.name}</strong>
        {team.slots.length > 0 ? (
          <span className="widget-team">
            {team.slots.map((s) => {
              const unit = byId.get(s.unitId);
              return unit && <Portrait key={s.unitId} unit={unit} />;
            })}
          </span>
        ) : (
          <span className="muted">Nobody on it yet</span>
        )}
        {team.slots.length > 0 && (
          <span className={sp.short > 0 ? 'bad' : undefined}>
            Turn 1: {sp.spent} of {sp.start} SP{sp.short > 0 ? `, ${sp.short} short` : ''}
          </span>
        )}
      </button>
      <button
        type="button"
        className="widget"
        onClick={() => {
          open('/today');
        }}
      >
        <small>Today</small>
        <strong>
          {done} of {daily.length} done
        </strong>
        <Meter max={Math.max(1, daily.length)} value={done} label="Dailies done" />
        <span>Reset in {inWords(untilReset(now, resetHour))}</span>
      </button>
    </aside>
  );
}
