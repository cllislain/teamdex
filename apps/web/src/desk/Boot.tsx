import { useEffect, useState } from 'react';
import { Mark } from './icons.tsx';

interface Props {
  readonly power: 'off' | 'starting';
  /** What the start-up screen reports, one line at a time. */
  readonly lines: readonly string[];
  readonly onStart: () => void;
  readonly onDone: () => void;
}

const STEP = 260;

/** The dark screen before the desktop: waiting for the power button, or starting up. */
export function Boot({ power, lines, onStart, onDone }: Props) {
  const [shown, setShown] = useState(0);
  useEffect(() => {
    if (power !== 'starting') return;
    if (shown > lines.length + 1) {
      onDone();
      return;
    }
    const timer = setTimeout(() => {
      setShown(shown + 1);
    }, STEP);
    return () => {
      clearTimeout(timer);
    };
  }, [power, shown, lines.length, onDone]);

  const press = power === 'off' ? onStart : onDone;
  useEffect(() => {
    addEventListener('keydown', press);
    return () => {
      removeEventListener('keydown', press);
    };
  }, [press]);

  if (power === 'off') {
    return (
      <button type="button" className="boot off" onClick={press} autoFocus>
        <Mark />
        <span>Press any key to start</span>
      </button>
    );
  }
  return (
    <div className="boot starting" onClick={press} role="status" aria-label="Starting teamdex">
      <div className="boot-lines" aria-hidden="true">
        <p className="boot-brand">
          <Mark /> teamdex
        </p>
        {lines.slice(0, shown).map((line) => (
          <p key={line}>
            <span>{line.split(':')[0]}</span>
            <span>{line.split(':')[1]}</span>
          </p>
        ))}
        <p className="boot-skip">Any key skips this</p>
      </div>
    </div>
  );
}
