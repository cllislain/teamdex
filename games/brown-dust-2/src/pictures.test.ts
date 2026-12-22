import { describe, expect, it } from 'vitest';
import { PICTURE_SETS, roster, unitForNewPortrait } from './index.ts';

const gameIdOfPortrait = PICTURE_SETS.portrait.idOf;

describe('portrait file names', () => {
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
    const unit = unitForNewPortrait('000577', roster);
    expect(unit).toMatchObject({ character: 'Rou', groupId: 'rou', costume: 'New costume 77' });
  });

  it('gives someone new a group of their own', () => {
    const a = unitForNewPortrait('999901', roster);
    const b = unitForNewPortrait('999902', roster);
    expect(a.groupId).toBe(b.groupId);
    expect(a.id).not.toBe(b.id);
  });
});

describe('the other picture sets', () => {
  it('reads outfits, gear and elements', () => {
    expect(PICTURE_SETS.outfit.idOf('icon_costume004101_202.png')).toBe('004101');
    expect(PICTURE_SETS.outfit.idOf('icon_costume000396_221.png')).toBeNull();
    expect(PICTURE_SETS.outfit.idOf('icon_costume066802_143_censorship.png')).toBeNull();
    expect(PICTURE_SETS.gear.idOf('icon_equipment9675_166.png')).toBe('9675');
    expect(PICTURE_SETS.element.idOf('elementicon3_3.png')).toBe('3');
    expect(PICTURE_SETS.element.idOf('roguelike_elementicon3.png')).toBeNull();
  });
});
