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
          onBlur={() => {
            setTyped(null);
          }}
        />
        {unit !== undefined && <span aria-hidden="true">{unit}</span>}
      </span>
    </label>
  );
}
