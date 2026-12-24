import { ELEMENTS, type Element } from '@teamdex/game-brown-dust-2';
import { useState } from 'react';
import { elementPicture, initials, type Unit } from '../units.ts';

interface PictureProps {
  readonly src: string | null;
  /** Shown as initials when there is no picture. */
  readonly name: string;
  readonly className?: string;
  readonly lazy?: boolean;
  readonly element?: Element | undefined;
}

/** What stands in for a picture nobody has: the first letters on the plastic of its element. */
const StandIn = ({ name, className, element }: Pick<PictureProps, 'name' | 'className' | 'element'>) => (
  <svg
    className={`picture stand-in ${className ?? ''}`}
    data-element={element}
    viewBox="0 0 100 100"
    aria-hidden="true"
  >
    <rect width="100" height="100" />
    <circle cx="74" cy="26" r="34" />
    <path d="M0 78Q26 62 52 74T100 68V100H0Z" />
    <text x="50" y="54" textAnchor="middle" dominantBaseline="central">
      {initials(name)}
    </text>
  </svg>
);

/** A game picture beside its name in text, so it needs no description of its own. */
export function Picture({ src, name, className = '', lazy = false, element }: PictureProps) {
  const [broken, setBroken] = useState<string | null>(null);
  if (src === null || broken === src) {
    return <StandIn name={name} className={className} element={element} />;
  }
  return (
    <img
      className={`picture ${className}`}
      src={src}
      alt=""
      draggable={false}
      loading={lazy ? 'lazy' : 'eager'}
      onError={() => {
        setBroken(src);
      }}
    />
  );
}

export const Portrait = ({
  unit,
  className = '',
  lazy = false,
}: {
  unit: Unit;
  className?: string;
  lazy?: boolean;
}) => (
  <Picture
    src={unit.portrait}
    name={unit.costume}
    className={className}
    lazy={lazy}
    element={unit.attributes?.element}
  />
);

export const ElementIcon = ({ element }: { element: Element }) => (
  <img className="element" src={elementPicture(element)} alt={ELEMENTS[element].name} title={ELEMENTS[element].name} />
);

export const Stars = ({ count }: { count: number }) => (
  <span className="stars" role="img" aria-label={`${count} stars`}>
    {'★'.repeat(count)}
  </span>
);
