import { useEffect, useMemo, useRef } from 'react';
import { PlaceContext, type Place } from '../router.tsx';
import type { Opened } from './apps.tsx';
import { Icon } from './icons.tsx';
import { keyOf } from './windows.ts';

/** Addresses that are about one thing in a list. They open beside the list instead of in a window of their own. */
export const isPage = (to: string): boolean => /^\/(?:characters|files|guide)\/[^/?]+/.test(to);

interface Props {
  readonly to: string;
  readonly page: Opened;
  readonly open: (to: string) => void;
  readonly onTurn: (to: string) => void;
  readonly onClose: () => void;
  /** Gives the page a window of its own. */
  readonly onPopOut: () => void;
}

/** The manual that came with the cartridge: it slides out from behind a window, and its page turns. */
export function Booklet({ to, page, open, onTurn, onClose, onPopOut }: Props) {
  const cover = useRef<HTMLElement>(null);
  useEffect(() => {
    const back = document.activeElement;
    cover.current?.focus({ preventScroll: true });
    return () => {
      if (back instanceof HTMLElement && back.isConnected) back.focus({ preventScroll: true });
    };
  }, []);
  const inside = useMemo<Place>(() => ({ to, open, navigate: onTurn }), [to, open, onTurn]);
  const { View, title, sign } = page;
  return (
    <section ref={cover} className="booklet" aria-label={`Booklet: ${title}`} tabIndex={-1}>
      <header>
        <h2>
          <Icon sign={sign} /> <span>{title}</span>
        </h2>
        <button
          type="button"
          className="quiet"
          aria-label="Open in a window"
          title="Open in a window"
          onClick={onPopOut}
        >
          <Icon sign="free" />
        </button>
        <button type="button" className="quiet" aria-label="Close the booklet" title="Close (Esc)" onClick={onClose}>
          <Icon sign="close" />
        </button>
      </header>
      {/* Another subject turns the page. Another costume of the same character does not. */}
      <div className="booklet-page" key={keyOf(to)}>
        <PlaceContext value={inside}>
          <View />
        </PlaceContext>
      </div>
    </section>
  );
}
