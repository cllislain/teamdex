import { useSyncExternalStore } from 'react';
import type { Size } from './windows.ts';

/** The console's height at the bottom. styles.css has the same number. */
export const BAR = 76;
const PHONE = 720;

const watchSize = (changed: () => void) => {
  addEventListener('resize', changed);
  return () => {
    removeEventListener('resize', changed);
  };
};
const readSize = () => `${innerWidth} ${innerHeight}`;

/** The room windows have, without the console. On a phone every window fills it. */
export function useDeskSize(): { readonly desk: Size; readonly phone: boolean } {
  const [w = 0, h = 0] = useSyncExternalStore(watchSize, readSize).split(' ').map(Number);
  return { desk: { w, h: h - BAR }, phone: w < PHONE };
}

function useMedia(text: string): boolean {
  return useSyncExternalStore(
    (changed) => {
      const query = matchMedia(text);
      query.addEventListener('change', changed);
      return () => {
        query.removeEventListener('change', changed);
      };
    },
    () => matchMedia(text).matches,
  );
}
export const useDarkSystem = (): boolean => useMedia('(prefers-color-scheme: dark)');
export const useStillness = (): boolean => useMedia('(prefers-reduced-motion: reduce)');

const watchMinute = (changed: () => void) => {
  const timer = setInterval(changed, 1000);
  return () => {
    clearInterval(timer);
  };
};
/** The time, in whole minutes. */
export function useMinute(): Date {
  return new Date(useSyncExternalStore(watchMinute, () => Math.floor(Date.now() / 60_000)) * 60_000);
}
