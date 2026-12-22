const DAY = 86_400_000;

/** The game's own calendar day, as 2026-12-23. It changes at the reset hour, not at midnight. */
export const gameDay = (now: number, resetHour: number): string =>
  new Date(now - resetHour * 3_600_000).toISOString().slice(0, 10);

/** The Monday that starts a game day's week. */
export function weekOf(day: string): string {
  const time = Date.parse(day);
  const sinceMonday = (new Date(time).getUTCDay() + 6) % 7;
  return new Date(time - sinceMonday * DAY).toISOString().slice(0, 10);
}

/** Whether something ticked off on `done` still counts today. */
export const isDone = (done: string | null, every: 'day' | 'week', today: string): boolean =>
  done !== null && (every === 'day' ? done === today : weekOf(done) === weekOf(today));

/** Minutes until the next reset. */
export function untilReset(now: number, resetHour: number): number {
  const next = Date.parse(gameDay(now, resetHour)) + DAY + resetHour * 3_600_000;
  return Math.ceil((next - now) / 60_000);
}

export const inWords = (minutes: number): string => {
  const [h, m] = [Math.floor(minutes / 60), minutes % 60];
  return h > 0 ? `${h} h ${m} min` : `${m} min`;
};

/** Whole days from today until a date. Negative once it has passed. */
export const daysUntil = (date: string, today: string): number =>
  Math.round((Date.parse(date) - Date.parse(today)) / DAY);
