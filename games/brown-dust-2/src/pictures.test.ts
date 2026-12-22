import { describe, expect, it } from 'vitest';
import { gameIdOfPortrait, roster, unitForNewPortrait } from './index.ts';

describe('gameIdOfPortrait', () => {
  it('reads the id, with or without the number after it', () => {
    expect(gameIdOfPortrait('illust_inven_char000101_1.png')).toBe('000101');
    expect(gameIdOfPortrait('illust_inven_char060401.png')).toBe('060401');
  });

  it.each([
    ['a skin', 'illust_inven_char000296_174.png'],
    ['someone not playable (05)', 'illust_inven_char050001_145.png'],
    ['someone not playable (7)', 'illust_inven_char704001_52.png'],
    ['another picture set', 'illust_char000101.png'],
    ['a path', '../illust_inven_char000101_1.png'],
    ['another file type', 'illust_inven_char000101_1.png.html'],
  ])('leaves out %s', (_, file) => {
    expect(gameIdOfPortrait(file)).toBeNull();
  });
});

describe('unitForNewPortrait', () => {
  it("joins a known character's group, so a team still takes only one of them", () => {
    const rou = roster.find((u) => u.character === 'Rou');
    const unit = unitForNewPortrait(`${rou?.gameId?.slice(0, 4) ?? ''}77`, roster);
    expect(unit).toMatchObject({ character: 'Rou', groupId: 'rou', costume: 'New costume 77', tint: rou?.tint });
  });

  it('gives someone new a look and a group of their own', () => {
    const a = unitForNewPortrait('999901', roster);
    const b = unitForNewPortrait('999902', roster);
    expect(a.groupId).toBe(b.groupId);
    expect(a.tint).toMatch(/^#[0-9a-f]{6}$/);
    expect(a.id).not.toBe(b.id);
  });
});
