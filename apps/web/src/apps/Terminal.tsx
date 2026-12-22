import { useEffect, useRef, useState } from 'react';
import { useTeamdex } from '../context.ts';
import { COMMANDS, runLine, type Line } from '../terminal.ts';

interface Entry {
  readonly typed: string;
  readonly lines: readonly Line[];
}

/** teamdex by keyboard. */
export function Terminal() {
  const desk = useTeamdex();
  const [entries, setEntries] = useState<readonly Entry[]>([]);
  const [text, setText] = useState('');
  const [back, setBack] = useState(0);
  const end = useRef<HTMLFormElement>(null);
  const field = useRef<HTMLInputElement>(null);
  useEffect(() => {
    end.current?.scrollIntoView({ block: 'end' });
  }, [entries]);
  const recall = (steps: number) => {
    const next = Math.min(entries.length, Math.max(0, steps));
    setBack(next);
    setText(next === 0 ? '' : (entries.at(-next)?.typed ?? ''));
  };
  return (
    <div
      className="app terminal"
      onClick={() => {
        // Selecting text to copy it should not jump away.
        if (getSelection()?.isCollapsed === true) field.current?.focus();
      }}
    >
      <p className="muted">Type help to see what works here.</p>
      <div role="log" aria-label="Output">
        {entries.map((entry, i) => (
          <div key={i}>
            <p className="typed">{entry.typed}</p>
            {entry.lines.map((line, k) => (
              <p key={k}>
                {typeof line === 'string' ? (
                  line
                ) : (
                  <button
                    type="button"
                    className="link"
                    onClick={() => {
                      desk.open(line.to);
                    }}
                  >
                    {line.text}
                  </button>
                )}
              </p>
            ))}
          </div>
        ))}
      </div>
      <form
        ref={end}
        onSubmit={(e) => {
          e.preventDefault();
          const typed = text.trim();
          setText('');
          setBack(0);
          if (typed === '') return;
          const lines = runLine(typed, desk);
          setEntries(typed.toLowerCase() === 'clear' ? [] : [...entries, { typed, lines }].slice(-100));
        }}
      >
        <span aria-hidden="true">&gt;</span>
        <input
          ref={field}
          aria-label="Command"
          autoFocus
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
          }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowUp' && !e.altKey) recall(back + 1);
            else if (e.key === 'ArrowDown' && !e.altKey) recall(back - 1);
            else if (e.key === 'Tab' && text !== '' && !text.includes(' ')) {
              const match = Object.keys(COMMANDS).find((c) => c.startsWith(text.toLowerCase()));
              if (match === undefined) return;
              setText(`${match} `);
            } else return;
            e.preventDefault();
          }}
        />
      </form>
    </div>
  );
}
