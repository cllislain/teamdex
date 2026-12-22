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

  it('gives all 88 characters an emblem of their own', () => {
    const emblems = new Map(roster.map((u) => [u.character, JSON.stringify(u.emblem)]));
    expect(emblems.size).toBe(88);
    expect(new Set(emblems.values()).size).toBe(88);
  });

  it('draws the same object for costumes that share a name, in different colours', () => {
    const party = roster.filter((u) => u.costume === 'Pool Party');
    expect(party.map((u) => u.object)).toEqual(['ball', 'ball', 'ball', 'ball', 'ball']);
    expect(new Set(party.map((u) => u.tint)).size).toBe(5);
  });

  it('keeps the narrow rules ahead of the broad ones', () => {
    expect(find('rou-red-riding-hood')?.object).toBe('hood');
    expect(find('teresse-beachside-angel')?.object).toBe('shell');
    expect(find('wilhelmina-frozen-queen')?.object).toBe('flake');
  });

  it('falls back to initials when no rule fits', () => {
    expect(find('granhildr-the-void')?.object).toBeNull();
  });
});
