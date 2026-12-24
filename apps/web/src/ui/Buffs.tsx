import { BUFF_SIGNS } from '../buff-signs.ts';
import { picture } from '../edition.ts';
import { brownDust2 as pack } from '@teamdex/game-brown-dust-2';

/** One or more buffs as signs. The name shows on hover and is read aloud. */
export function Buffs({ ids }: { ids: readonly string[] }) {
  return (
    <span className="buffs">
      {pack.buffCategories.map(
        ({ id, name }) =>
          ids.includes(id) && <img key={id} src={picture('buff', BUFF_SIGNS[id] ?? '')} alt={name} title={name} />,
      )}
    </span>
  );
}
