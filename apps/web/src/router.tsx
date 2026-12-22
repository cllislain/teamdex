import { useSyncExternalStore, type AnchorHTMLAttributes } from 'react';

const CHANGED = 'teamdex:address';
const watch = (changed: () => void) => {
  addEventListener('popstate', changed);
  addEventListener(CHANGED, changed);
  return () => {
    removeEventListener('popstate', changed);
    removeEventListener(CHANGED, changed);
  };
};

/** The path and query of the page that is open. */
export function useAddress(): { path: string; query: URLSearchParams } {
  const address = useSyncExternalStore(watch, () => location.pathname + location.search);
  const { pathname, searchParams } = new URL(address, location.origin);
  return { path: pathname, query: searchParams };
}

export function go(to: string): void {
  history.pushState(null, '', to);
  dispatchEvent(new Event(CHANGED));
  scrollTo(0, 0);
}

/** Changes the query without a new step in the browser's history, so Back leaves the page instead of undoing filters. */
export function setQuery(changes: Readonly<Record<string, string | null>>): void {
  const url = new URL(location.href);
  for (const [key, value] of Object.entries(changes)) {
    if (value === null || value === '') url.searchParams.delete(key);
    else url.searchParams.set(key, value);
  }
  history.replaceState(null, '', url);
  dispatchEvent(new Event(CHANGED));
}

type Props = AnchorHTMLAttributes<HTMLAnchorElement> & { readonly to: string };

/** A real link that opens inside the page. Ctrl, Shift and the middle button keep working. */
export function Link({ to, ...rest }: Props) {
  return (
    <a
      href={to}
      onClick={(e) => {
        if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        go(to);
      }}
      {...rest}
    />
  );
}
