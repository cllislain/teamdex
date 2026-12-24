import { outside } from './edition.ts';
import { createContext, use, type AnchorHTMLAttributes } from 'react';

/** What a window lets its content do. */
export interface Place {
  /** The address inside this window. */
  readonly to: string;
  /** Changes this window's address. */
  readonly navigate: (to: string) => void;
  /** Opens an address in the window it belongs to. */
  readonly open: (to: string) => void;
  /** The address in the booklet beside this window, if one is open. */
  readonly book?: string | null;
}

export const PlaceContext = createContext<Place | null>(null);

export function usePlace(): Place {
  const place = use(PlaceContext);
  if (!place) throw new Error('This belongs inside a window.');
  return place;
}

export type SetQuery = (changes: Readonly<Record<string, string | null>>) => void;

/** The query of the window this is in, and a way to change it. */
export function useQuery(): { readonly query: URLSearchParams; readonly setQuery: SetQuery } {
  const { to, navigate } = usePlace();
  const [path = '/', search = ''] = to.split('?');
  const query = new URLSearchParams(search);
  return {
    query,
    setQuery: (changes) => {
      const next = new URLSearchParams(query);
      for (const [key, value] of Object.entries(changes)) {
        if (value === null || value === '') next.delete(key);
        else next.set(key, value);
      }
      const text = next.toString();
      navigate(text === '' ? path : `${path}?${text}`);
    },
  };
}

type Props = AnchorHTMLAttributes<HTMLAnchorElement> & { readonly to: string };

/** A real link that opens a window. Ctrl, Shift and the middle button still open a browser tab. */
export function Link({ to, ...rest }: Props) {
  const { open } = usePlace();
  return (
    <a
      href={outside(to)}
      onClick={(e) => {
        if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        open(to);
      }}
      {...rest}
    />
  );
}
