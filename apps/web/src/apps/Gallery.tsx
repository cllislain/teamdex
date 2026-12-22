import { useEffect, useMemo, useRef, useState } from 'react';
import { useTeamdex } from '../context.ts';
import { useStillness } from '../desk/useDesk.ts';
import { useQuery } from '../router.tsx';
import { GalleryScene, type GalleryCard } from '../scene/gallery.ts';
import { AttributeFilters, Choice, ClearFilters, passes, SearchBox } from '../ui/Filters.tsx';
import { Portrait } from '../ui/Picture.tsx';
import { initials, matches } from '../units.ts';

const colour = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(`--${name}`).trim();

/** Every card on a 3D shelf. */
export function Gallery() {
  const { units, save, open } = useTeamdex();
  const { query, setQuery } = useQuery();
  const still = useStillness();
  const canvas = useRef<HTMLCanvasElement>(null);
  const [scene, setScene] = useState<GalleryScene | null>(null);
  const have = query.get('have');
  const search = query.toString();
  const { owned } = save;
  const cards = useMemo(() => {
    const now = new URLSearchParams(search);
    return units.filter(
      (u) => passes(now, u) && (now.get('have') === null || u.id in owned) && matches(now.get('q') ?? '', u.name),
    );
  }, [units, search, owned]);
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
    };
  }, []);
  const faces = useRef<{ readonly cards: readonly GalleryCard[]; readonly index: number }>({ cards: [], index: 0 });
  useEffect(() => {
    faces.current = {
      index,
      cards: cards.map((u) => ({
        id: u.id,
        picture: u.portrait,
        name: u.character,
        initials: initials(u.costume),
        colour: colour(u.attributes?.element ?? 'steel'),
      })),
    };
  });
  useEffect(() => {
    scene?.setCards(faces.current.cards, faces.current.index);
  }, [scene, ids]);
  useEffect(() => {
    scene?.setAccent(colour(unit?.attributes?.element ?? 'steel'));
    scene?.go(index, still);
  }, [scene, index, still, unit]);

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
        <Choice name="have" label="Owned" options={[['yes', 'Owned']]} />
        <ClearFilters />
      </div>
      <div
        className="shelf"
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
          className="shelf-step before"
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
          className="shelf-step after"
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
        <div className="row shelf-name" role="status">
          <span>
            <strong>{unit.costume}</strong>
            <small>
              {unit.character}. {index + 1} of {cards.length}
              {have === null && (unit.id in owned ? `. Owned +${owned[unit.id] ?? 0}` : '. Not owned')}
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
