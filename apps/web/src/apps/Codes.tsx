import { useState } from 'react';
import { useTeamdex } from '../context.ts';
import { daysUntil, gameDay } from '../days.ts';
import { Icon } from '../desk/icons.tsx';
import { useMinute } from '../desk/useDesk.ts';
import type { Save } from '../save.ts';

/** Coupon codes, and which of them are used. */
export function Codes() {
  const { save, dispatch } = useTeamdex();
  const today = gameDay(useMinute().getTime(), save.desk.resetHour);
  const [code, setCode] = useState('');
  const [copied, setCopied] = useState<string | null>(null);
  const write = (codes: Save['codes'], say?: string) => {
    dispatch({ type: 'set', part: { codes }, ...(say !== undefined && { say }) });
  };
  const over = (c: Save['codes'][number]) => c.until !== null && daysUntil(c.until, today) < 0;
  const order = (c: Save['codes'][number]) => (c.used ? 2 : 0) + (over(c) ? 1 : 0);
  const left = save.codes.filter((c) => !c.used && !over(c)).length;
  const ends = (until: string | null) => {
    if (until === null) return 'no end date';
    const days = daysUntil(until, today);
    return days < 0 ? 'over' : days === 0 ? 'last day' : `${days} ${days === 1 ? 'day' : 'days'} left`;
  };
  return (
    <div className="app">
      <p>
        {left} not used yet. Redeem them on the{' '}
        <a href="https://redeem.bd2.pmang.cloud/bd2/index.html?lang=en-EN" target="_blank" rel="noreferrer">
          official coupon page
        </a>
        , then tick them here.
      </p>
      <ul className="codes">
        {save.codes
          .toSorted((a, b) => order(a) - order(b))
          .map((c) => (
            <li key={c.code} className={c.used || over(c) ? 'spent' : undefined}>
              <label className="check">
                <input
                  type="checkbox"
                  checked={c.used}
                  aria-label={`${c.code} is used`}
                  onChange={() => {
                    write(save.codes.map((x) => (x.code === c.code ? { ...x, used: !x.used } : x)));
                  }}
                />
                <code>{c.code}</code>
              </label>
              <span className="muted">
                {c.gives === '' ? '' : `${c.gives}, `}
                {ends(c.until)}
              </span>
              <button
                type="button"
                onClick={() => {
                  void navigator.clipboard.writeText(c.code).then(() => {
                    setCopied(c.code);
                  });
                }}
              >
                {copied === c.code ? 'Copied' : 'Copy'}
              </button>
              <button
                type="button"
                className="quiet"
                aria-label={`Remove ${c.code}`}
                title="Remove"
                onClick={() => {
                  write(
                    save.codes.filter((x) => x.code !== c.code),
                    `${c.code} is off the list.`,
                  );
                }}
              >
                <Icon sign="close" />
              </button>
            </li>
          ))}
      </ul>
      <form
        className="row"
        onSubmit={(e) => {
          e.preventDefault();
          const next = code.trim();
          if (next === '' || save.codes.some((c) => c.code === next)) return;
          write([{ code: next, gives: '', until: null, used: false }, ...save.codes]);
          setCode('');
        }}
      >
        <input
          aria-label="New code"
          placeholder="New code"
          maxLength={40}
          value={code}
          onChange={(e) => {
            setCode(e.target.value);
          }}
        />
        <button type="submit">Add</button>
      </form>
    </div>
  );
}
