import { useEffect, useMemo, useState } from 'react';
import { useTeamdex } from '../context.ts';
import { Mark } from '../desk/icons.tsx';
import { play } from '../desk/sound.ts';
import { Portrait } from '../ui/Picture.tsx';
import type { Unit } from '../units.ts';

const PAIRS = 10;

function shuffled<T>(list: readonly T[]): T[] {
  const next = [...list];
  for (let i = next.length - 1; i > 0; i--) {
    const k = Math.floor(Math.random() * (i + 1));
    [next[i], next[k]] = [next[k] as T, next[i] as T];
  }
  return next;
}
const deal = (units: readonly Unit[]): Unit[] => {
  const faces = shuffled(units.filter((u) => u.portrait !== null)).slice(0, PAIRS);
  return shuffled([...faces, ...faces]);
};

/** Find the pairs. */
export function Memory() {
  const { units, save, dispatch } = useTeamdex();
  const [cards, setCards] = useState(() => deal(units));
  const [up, setUp] = useState<readonly number[]>([]);
  const [found, setFound] = useState<readonly string[]>([]);
  const [moves, setMoves] = useState(0);
  const won = cards.length > 0 && found.length === cards.length / 2;
  const { best } = save;
  const record = useMemo(() => won && (best === null || moves < best), [won, best, moves]);

  useEffect(() => {
    if (record) dispatch({ type: 'set', part: { best: moves } });
  }, [record, moves, dispatch]);
  useEffect(() => {
    if (up.length < 2) return;
    const timer = setTimeout(() => {
      setUp([]);
    }, 800);
    return () => {
      clearTimeout(timer);
    };
  }, [up]);

  const turn = (i: number) => {
    const card = cards[i];
    if (!card || up.length === 2 || up.includes(i) || found.includes(card.id)) return;
    const next = [...up, i];
    play('tick');
    setUp(next);
    if (next.length < 2) return;
    setMoves(moves + 1);
    if (cards[next[0] ?? -1] === card) {
      play('good');
      setFound([...found, card.id]);
      setUp([]);
    }
  };
  if (cards.length === 0) return <p className="app muted">This needs the portraits, and they are not there.</p>;
  return (
    <div className="app">
      <div className="row">
        <strong role="status">{won ? `All pairs in ${moves} moves` : `${moves} moves`}</strong>
        <span className="muted">{best === null ? 'No best yet' : `Best: ${best}`}</span>
        <button
          type="button"
          onClick={() => {
            setCards(deal(units));
            setUp([]);
            setFound([]);
            setMoves(0);
          }}
        >
          New game
        </button>
      </div>
      <div className="memory">
        {cards.map((card, i) => {
          const open = up.includes(i) || found.includes(card.id);
          return (
            <button
              key={i}
              type="button"
              className={open ? 'open' : undefined}
              data-element={card.attributes?.element}
              aria-label={open ? card.name : `Card ${i + 1}, face down`}
              disabled={found.includes(card.id)}
              onClick={() => {
                turn(i);
              }}
            >
              {open ? <Portrait unit={card} /> : <Mark />}
            </button>
          );
        })}
      </div>
    </div>
  );
}
