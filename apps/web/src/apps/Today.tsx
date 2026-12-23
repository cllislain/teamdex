import { useState } from 'react';
import { useTeamdex } from '../context.ts';
import { daysUntil, gameDay, inWords, isDone, untilReset } from '../days.ts';
import { Icon } from '../desk/icons.tsx';
import { play } from '../desk/sound.ts';
import { useMinute } from '../desk/useDesk.ts';
import { Link } from '../router.tsx';
import type { Save } from '../save.ts';

/** What there is to do each day and week. Ticks clear themselves at the reset. */
export function Today() {
  const { save, dispatch } = useTeamdex();
  const now = useMinute();
  const { resetHour } = save.desk;
  const today = gameDay(now.getTime(), resetHour);
  const [text, setText] = useState('');
  const [every, setEvery] = useState<'day' | 'week'>('day');
  const write = (tasks: Save['tasks'], say?: string) => {
    dispatch({ type: 'set', part: { tasks }, ...(say !== undefined && { say }) });
  };
  const ending = save.codes.filter((c) => {
    const days = c.until === null || c.used ? -1 : daysUntil(c.until, today);
    return days >= 0 && days <= 10;
  });
  return (
    <div className="app">
      <p className="today-head">
        <strong>{now.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}</strong>
        <span className="muted">Reset in {inWords(untilReset(now.getTime(), resetHour))}</span>
      </p>
      {(['day', 'week'] as const).map((kind) => {
        const tasks = save.tasks.filter((t) => t.every === kind);
        const done = tasks.filter((t) => isDone(t.done, kind, today)).length;
        return (
          <section key={kind}>
            <div className="lineup-head">
              <h3>
                {kind === 'day' ? 'Every day' : 'Every week'}{' '}
                <small className="muted">
                  {done} of {tasks.length}
                </small>
              </h3>
              {done < tasks.length && (
                <button
                  type="button"
                  onClick={() => {
                    play('good');
                    write(
                      save.tasks.map((t) => (t.every === kind ? { ...t, done: today } : t)),
                      kind === 'day' ? 'Done for today.' : 'Done for this week.',
                    );
                  }}
                >
                  All done
                </button>
              )}
            </div>
            <ul className="tasks">
              {tasks.map((task) => {
                const ticked = isDone(task.done, kind, today);
                return (
                  <li key={task.id}>
                    <label className="check">
                      <input
                        type="checkbox"
                        checked={ticked}
                        onChange={() => {
                          play(ticked ? 'tick' : 'good');
                          write(save.tasks.map((t) => (t.id === task.id ? { ...t, done: ticked ? null : today } : t)));
                        }}
                      />
                      {task.text}
                    </label>
                    <button
                      type="button"
                      className="quiet"
                      aria-label={`Remove ${task.text}`}
                      title="Remove"
                      onClick={() => {
                        write(
                          save.tasks.filter((t) => t.id !== task.id),
                          `${task.text} is off the list.`,
                        );
                      }}
                    >
                      <Icon sign="close" />
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
      {ending.length > 0 && (
        <p>
          {ending.length === 1 ? 'One code ends' : `${ending.length} codes end`} soon:{' '}
          {ending.map((c) => c.code).join(', ')}. <Link to="/codes">Open Codes</Link>
        </p>
      )}
      <form
        className="row"
        onSubmit={(e) => {
          e.preventDefault();
          if (text.trim() === '') return;
          write([...save.tasks, { id: crypto.randomUUID(), text: text.trim(), every, done: null }]);
          setText('');
        }}
      >
        <input
          aria-label="New task"
          placeholder="New task"
          maxLength={200}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
          }}
        />
        <select
          aria-label="How often"
          value={every}
          onChange={(e) => {
            setEvery(e.target.value === 'week' ? 'week' : 'day');
          }}
        >
          <option value="day">Daily</option>
          <option value="week">Weekly</option>
        </select>
        <button type="submit">Add</button>
      </form>
    </div>
  );
}
