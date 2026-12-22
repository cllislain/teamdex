import { describe, expect, it } from 'vitest';
import { daysUntil, gameDay, inWords, isDone, untilReset, weekOf } from './days.ts';

const at = (text: string) => Date.parse(text);

describe('game days', () => {
  it('change at the reset hour', () => {
    expect(gameDay(at('2026-12-23T00:30:00Z'), 0)).toBe('2026-12-23');
    expect(gameDay(at('2026-12-23T00:30:00Z'), 1)).toBe('2026-12-22');
    expect(untilReset(at('2026-12-23T23:15:00Z'), 0)).toBe(45);
    expect(untilReset(at('2026-12-23T00:30:00Z'), 1)).toBe(30);
    expect(inWords(45)).toBe('45 min');
    expect(inWords(125)).toBe('2 h 5 min');
  });

  it('count weeks from Monday', () => {
    expect(weekOf('2026-12-23')).toBe('2026-12-21');
    expect(weekOf('2026-12-27')).toBe('2026-12-21');
    expect(weekOf('2026-12-28')).toBe('2026-12-28');
  });

  it('know what still counts as done', () => {
    expect(isDone('2026-12-22', 'day', '2026-12-23')).toBe(false);
    expect(isDone('2026-12-23', 'day', '2026-12-23')).toBe(true);
    expect(isDone('2026-12-21', 'week', '2026-12-27')).toBe(true);
    expect(isDone('2026-12-21', 'week', '2026-12-28')).toBe(false);
    expect(isDone(null, 'week', '2026-12-28')).toBe(false);
    expect(daysUntil('2026-12-31', '2026-12-23')).toBe(8);
  });
});
