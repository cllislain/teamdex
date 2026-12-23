import { ELEMENTS } from '@teamdex/game-brown-dust-2';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useTeamdex } from '../context.ts';
import { useStillness } from '../desk/useDesk.ts';
import { useQuery } from '../router.tsx';
import { GalleryScene, type GalleryCard } from '../scene/gallery.ts';
import { pictureAt, placeOf } from '../scene/places.ts';
import { AttributeFilters, ClearFilters, MineFilter, passes, SearchBox } from '../ui/Filters.tsx';
import { Portrait } from '../ui/Picture.tsx';
import { matches } from '../units.ts';

const colour = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(`--${name}`).trim();

/** Every costume as a cartridge, in the place it comes from. */
export function Gallery() {
  const { units, open } = useTeamdex();
  const { query, setQuery } = useQuery();
  const still = useStillness();
  const canvas = useRef<HTMLCanvasElement>(null);
  const [scene, setScene] = useState<GalleryScene | null>(null);
  const search = query.toString();
  const cards = useMemo(() => {
    const now = new URLSearchParams(search);
    return units.filter((u) => passes(now, u) && (!now.has('mine') || u.mine) && matches(now.get('q') ?? '', u.name));
  }, [units, search]);
  // The chosen card is not part of what is filtered, so it must not rebuild the shelf.
  const ids = cards.map((c) => c.id).join();
  const index = Math.max(
    0,
    cards.findIndex((u) => u.id === query.get('card')),
  );
  const unit = cards[index];

  useEffect(() => {
    if (!canvas.current) return;
    let made: GalleryScene;
    try {
      made = new GalleryScene(canvas.current);
    } catch (error) {
      console.warn('The 3D gallery is off:', error);
      return;
    }
    setScene(made);
    return () => {
      made.dispose();
      setScene(null);
    };
  }, []);
  const faces = useRef<{ readonly cards: readonly GalleryCard[]; readonly index: number }>({ cards: [], index: 0 });
  useEffect(() => {
    faces.current = {
      index,
      cards: cards.map((u) => {
        const element = u.attributes?.element;
        return {
          id: u.id,
          title: u.costume,
          line: u.character,
          print: `${u.stars} STARS`,
          shell: colour(`shell-${element ?? 'steel'}`),
          place: `/pictures/place/${pictureAt(placeOf(undefined, u.id, element), 21)}.png`,
          portrait: u.portrait,
          emblem: element ? `/pictures/emblem/${ELEMENTS[element].emblem}.png` : null,
        };
      }),
    };
  });
  useEffect(() => {
    scene?.setCards(faces.current.cards, faces.current.index);
  }, [scene, ids]);
  const home = placeOf(undefined, unit?.id, unit?.attributes?.element);
  useEffect(() => {
    scene?.setStill(still);
    scene?.go(index);
  }, [scene, index, still]);
  // Waits a moment, so running along the row does not load every room on the way.
  useEffect(() => {
    const timer = setTimeout(() => {
      scene?.visit(home, `/pictures/place/${pictureAt(home, 21)}.png`);
    }, 250);
    return () => {
      clearTimeout(timer);
    };
  }, [scene, home]);

  const step = (by: number) => {
    const next = cards[Math.min(cards.length - 1, Math.max(0, index + by))];
    if (next) setQuery({ card: next.id });
  };
  return (
    <div
      className="app gallery"
      onKeyDown={(e) => {
        if (e.altKey || e.target instanceof HTMLInputElement) return;
        if (e.key === 'ArrowLeft') step(-1);
        else if (e.key === 'ArrowRight') step(1);
      }}
    >
      <div className="filters">
        <SearchBox label="Name or costume" />
        <AttributeFilters />
        <MineFilter />
        <ClearFilters />
      </div>
      <div
        className="showcase"
        data-costume={unit?.id}
        onPointerMove={(e) => {
          const box = e.currentTarget.getBoundingClientRect();
          scene?.point(((e.clientX - box.left) / box.width) * 2 - 1, ((e.clientY - box.top) / box.height) * 2 - 1);
        }}
        onWheel={(e) => {
          if (Math.abs(e.deltaY) + Math.abs(e.deltaX) > 8) step(Math.sign(e.deltaY + e.deltaX));
        }}
      >
        <canvas ref={canvas} aria-hidden="true" />
        {!scene && unit && <Portrait unit={unit} className="big" />}
        <button
          type="button"
          className="show-step before"
          aria-label="Previous card"
          disabled={index === 0}
          onClick={() => {
            step(-1);
          }}
        >
          ‹
        </button>
        <button
          type="button"
          className="show-step after"
          aria-label="Next card"
          disabled={index >= cards.length - 1}
          onClick={() => {
            step(1);
          }}
        >
          ›
        </button>
      </div>
      {unit ? (
        <div className="row show-name" role="status">
          <span>
            <strong>{unit.costume}</strong>
            <small>
              {unit.character}. {index + 1} of {cards.length}
            </small>
          </span>
          <button
            type="button"
            className="main"
            onClick={() => {
              open(`/characters/${unit.slug}?costume=${unit.id}`);
            }}
          >
            Open {unit.character}
          </button>
        </div>
      ) : (
        <p>No card matches these filters.</p>
      )}
    </div>
  );
}
