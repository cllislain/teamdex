import { useState } from 'react';

interface Props {
  readonly label: string;
  readonly value: number;
  readonly min?: number;
  readonly max: number;
  readonly unit?: string;
  readonly onChange: (value: number) => void;
}

/** A number that can be typed freely, and only counts once it is a sensible one. */
export function NumberField({ label, value, min = 0, max, unit, onChange }: Props) {
  const [typed, setTyped] = useState<string | null>(null);
  return (
    <label className="number">
      <span>{label}</span>
      <span className="number-box">
        <input
          type="text"
          inputMode="decimal"
          value={typed ?? String(value)}
          onChange={(e) => {
            const text = e.target.value.replace(',', '.');
            setTyped(text);
            const next = Number(text);
            if (text.trim() !== '' && Number.isFinite(next) && next >= min && next <= max) onChange(next);
          }}
          onFocus={(e) => {
            e.target.select();
          }}
          onKeyDown={(e) => {
            const by = { ArrowUp: 1, ArrowDown: -1 }[e.key];
            if (by === undefined) return;
            e.preventDefault();
            setTyped(null);
            onChange(Math.min(max, Math.max(min, value + by * (e.shiftKey ? 10 : 1))));
          }}
          onBlur={() => {
            // Too much becomes the most there can be, instead of nothing at all.
            const last = Number(typed);
            if (typed !== null && typed.trim() !== '' && Number.isFinite(last))
              onChange(Math.min(max, Math.max(min, last)));
            setTyped(null);
          }}
        />
        {unit !== undefined && <span aria-hidden="true">{unit}</span>}
      </span>
    </label>
  );
}
