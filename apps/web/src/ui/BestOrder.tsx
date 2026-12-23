import { brownDust2 as pack } from '@teamdex/game-brown-dust-2';
import { bestOrder } from '../best-order.ts';
import { useTeamdex } from '../context.ts';
import { playTeam } from '../fighters.ts';
import type { SavedTeam } from '../save.ts';

/** Puts the team in the action order that deals the most in the battle estimate. */
export function BestOrder({ team }: { team: SavedTeam }) {
  const { byId, save, dispatch } = useTeamdex();
  return (
    <button
      type="button"
      disabled={team.slots.length < 2}
      title="Tries every action order against the enemy set in Battle"
      onClick={() => {
        const start = pack.sharedResource?.start ?? 0;
        const now = playTeam(team, byId, save, start).total;
        const { slots, held, total } = bestOrder(team, byId, save, start);
        // Less than half a percent is not worth learning a new order for.
        if (total < now * 1.005) {
          dispatch({ type: 'say', text: 'This is the best order already.' });
          return;
        }
        const more =
          now > 0 ? `${((total / now - 1) * 100).toFixed(total < now * 1.1 ? 1 : 0)}% more damage` : 'more damage';
        const waits = byId.get(held[0] ?? '')?.character;
        dispatch({
          type: 'slots',
          slots,
          held,
          say: `New order: ${more}${waits ? `, ${waits} waits until turn 3` : ''}.`,
        });
      }}
    >
      Best order
    </button>
  );
}
