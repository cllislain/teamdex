import { brownDust2 as pack } from '@teamdex/game-brown-dust-2';

/** The game's own signs for what a skill gives. */
const SIGNS: Readonly<Record<string, string>> = {
  atk: '5',
  matk: '6',
  'crit-rate': '9',
  'crit-dmg': '10',
  vulnerability: '94',
  'property-dmg': '93',
  chain: '97',
  shred: '117',
  'energy-guard': '102',
  heal: '29',
  sp: '44',
};

/** One or more buffs as the game draws them. The name shows on hover and is read aloud. */
export function Buffs({ ids }: { ids: readonly string[] }) {
  return (
    <span className="buffs">
      {pack.buffCategories.map(
        ({ id, name }) =>
          ids.includes(id) && <img key={id} src={`/pictures/buff/${SIGNS[id] ?? ''}.png`} alt={name} title={name} />,
      )}
    </span>
  );
}
