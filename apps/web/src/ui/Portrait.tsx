import { useState } from 'react';
import { initials } from '../board/cards.ts';
import type { AppUnit } from '../units.ts';

/** A unit's portrait, or the costume's initials on the character's colour when there is no picture. */
export function Portrait({ unit }: { unit: AppUnit }) {
  const [broken, setBroken] = useState<string | null>(null);
  if (unit.portrait === null || broken === unit.portrait) {
    return (
      <span className="portrait letters" style={{ backgroundColor: unit.tint }} aria-hidden="true">
        {initials(unit.costume)}
      </span>
    );
  }
  const { portrait } = unit;
  return (
    <img
      className="portrait"
      src={portrait}
      alt=""
      draggable={false}
      onError={() => {
        setBroken(portrait);
      }}
    />
  );
}
