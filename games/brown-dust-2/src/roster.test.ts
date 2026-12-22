import { describe, expect, it } from 'vitest';
import { roster, rosterSource } from './index.ts';

const find = (id: string) => roster.find((u) => u.id === id);

describe('Brown Dust 2 roster', () => {
  it('has every costume the wiki counts, by stars', () => {
    const count = (stars: number) => roster.filter((u) => u.stars === stars).length;
    expect([count(5), count(4), count(3), roster.length]).toEqual([165, 13, 16, 194]);
    expect(rosterSource.license).toBe('CC BY-SA 4.0');
  });

  it('has a six-digit game id for every costume, whose first four digits belong to one character', () => {
    const owner = new Map<string, string>();
    for (const u of roster) {
      expect(u.gameId, u.name).toMatch(/^\d{6}$/);
      const prefix = u.gameId?.slice(0, 4) ?? '';
      expect(owner.get(prefix) ?? u.character).toBe(u.character);
      owner.set(prefix, u.character);
    }
    expect(find('helena-sunny-inn-hand')?.gameId).toBe('061003');
  });
});
