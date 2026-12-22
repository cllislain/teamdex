import { ELEMENTS, type Element } from '@teamdex/game-brown-dust-2';
import { useState } from 'react';
import { elementPicture, initials, type Unit } from '../units.ts';

interface PictureProps {
  readonly src: string | null;
  /** Shown as initials when there is no picture. */
  readonly name: string;
  readonly className?: string;
  readonly lazy?: boolean;
}

/** A game picture beside its name in text, so it needs no description of its own. */
export function Picture({ src, name, className = '', lazy = false }: PictureProps) {
  const [broken, setBroken] = useState<string | null>(null);
  if (src === null || broken === src) {
    return (
      <span className={`picture initials ${className}`} aria-hidden="true">
        {initials(name)}
      </span>
    );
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
}) => <Picture src={unit.portrait} name={unit.costume} className={className} lazy={lazy} />;

export const ElementIcon = ({ element }: { element: Element }) => (
  <img className="element" src={elementPicture(element)} alt={ELEMENTS[element].name} title={ELEMENTS[element].name} />
);

export const Stars = ({ count }: { count: number }) => (
  <span className="stars" role="img" aria-label={`${count} stars`}>
    {'★'.repeat(count)}
  </span>
);
