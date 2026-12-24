import { picture } from '../edition.ts';
import { DAMAGE, ELEMENTS, linesAt } from '@teamdex/game-brown-dust-2';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useTeamdex } from '../context.ts';
import { useStillness } from '../desk/useDesk.ts';
import { usePlace, useQuery } from '../router.tsx';
import { GalleryScene, type GalleryCard } from '../scene/gallery.ts';
import { pictureAt, placeOf } from '../scene/places.ts';
import { AttributeFilters, Choice, ClearFilters, MineFilter, passes, SearchBox } from '../ui/Filters.tsx';
import { Mini } from '../ui/Mini.tsx';
import { Portrait } from '../ui/Picture.tsx';
import { cooldownOf, matches, spOf, type Unit } from '../units.ts';

const colour = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(`--${name}`).trim();

const SORTS = { character: 'Character', element: 'Element', level: 'My level' } as const;
type Group = readonly [title: string | null, units: readonly Unit[]];

/** In the order he asked for, with a heading for every element or level. */
function grouped(units: readonly Unit[], by: string | null): readonly Group[] {
  const titleOf = (u: Unit): string =>
    by === 'level'
      ? u.mine
        ? `+${u.level}`
        : 'Not mine'
      : u.attributes
        ? ELEMENTS[u.attributes.element].name
        : 'Element not known';
  if (by !== 'level' && by !== 'element') return [[null, units]];
  const titles =
    by === 'level'
      ? ['+5', '+4', '+3', '+2', '+1', '+0', 'Not mine']
      : [...Object.values(ELEMENTS).map((e) => e.name), 'Element not known'];
  return titles.flatMap((title): Group[] => {
    const those = units.filter((u) => titleOf(u) === title);
    return those.length > 0 ? [[title, those]] : [];
  });
}

/** One costume up close in 3D, in the place it comes from, with all the others in a strip below. */
function UpClose({
  cards,
  card,
  onPick,
  onOpen,
}: {
  cards: readonly Unit[];
  card: string;
  onPick: (id: string) => void;
  onOpen: (unit: Unit) => void;
}) {
  const still = useStillness();
  const canvas = useRef<HTMLCanvasElement>(null);
  const strip = useRef<HTMLUListElement>(null);
  const [scene, setScene] = useState<GalleryScene | null>(null);
  // The chosen card is not part of what is filtered, so it must not rebuild the shelf.
  const ids = cards.map((c) => c.id).join();
  const index = Math.max(
    0,
    cards.findIndex((u) => u.id === card),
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
      cards: cards.map((u, i) => {
        const element = u.attributes?.element;
        const [sp, cooldown] = [spOf(u), cooldownOf(u)];
        const facts = [
          u.mine ? `+${u.level}` : 'Not mine',
          sp === null ? null : `${sp} SP`,
          cooldown === null ? null : `Cooldown ${cooldown}`,
        ];
        return {
          id: u.id,
          title: u.costume,
          line: u.attributes ? `${u.character}, ${DAMAGE[u.attributes.damage].toLowerCase()}` : u.character,
          print: `${u.stars} STARS, ${i + 1} OF ${cards.length}`,
          facts: facts.filter((f) => f !== null).join('   '),
          about: u.skill ? linesAt(u.skill, u.level) : ['Nobody lists this skill yet.'],
          shell: colour(`shell-${element ?? 'steel'}`),
          place: picture('place', pictureAt(placeOf(undefined, u.id, element), 21)),
          portrait: u.portrait,
          emblem: element ? picture('emblem', ELEMENTS[element].emblem) : null,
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
      scene?.visit(home, picture('place', pictureAt(home, 21)));
    }, 250);
    return () => {
      clearTimeout(timer);
    };
  }, [scene, home]);

  useLayoutEffect(() => {
    strip.current
      ?.querySelector('[aria-pressed="true"]')
      ?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: still ? 'instant' : 'smooth' });
  }, [index, ids, still]);

  const step = (by: number) => {
    const next = cards[Math.min(cards.length - 1, Math.max(0, index + by))];
    if (next) onPick(next.id);
  };
  const show = (chosen: Unit) => {
    if (!still) scene?.hop();
    onOpen(chosen);
  };
  if (!unit) return <p>No costume matches these filters.</p>;
  return (
    <div
      className="up-close"
      onKeyDown={(e) => {
        const by = {
          ArrowLeft: -1,
          ArrowRight: 1,
          PageUp: -10,
          PageDown: 10,
          Home: -cards.length,
          End: cards.length,
        }[e.key];
        if (e.altKey || by === undefined) return;
        e.preventDefault();
        step(by);
      }}
    >
      <div
        className="showcase"
        data-costume={unit.id}
        onPointerMove={(e) => {
          const box = e.currentTarget.getBoundingClientRect();
          scene?.point(((e.clientX - box.left) / box.width) * 2 - 1, ((e.clientY - box.top) / box.height) * 2 - 1);
        }}
        onWheel={(e) => {
          if (Math.abs(e.deltaY) + Math.abs(e.deltaX) > 8) step(Math.sign(e.deltaY + e.deltaX));
        }}
      >
        <canvas ref={canvas} aria-hidden="true" />
        {!scene && <Portrait unit={unit} className="big" />}
        <button
          type="button"
          className="show-open"
          aria-label={`Open ${unit.name}`}
          onClick={(e) => {
            // The cartridge in front opens its booklet, one beside it comes to the front.
            const hit = scene && e.detail > 0 ? scene.cardAt(e.clientX, e.clientY) : index;
            if (hit === index) show(unit);
            else if (hit !== null) step(hit - index);
          }}
        />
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
          autoFocus
          onClick={() => {
            step(1);
          }}
        >
          ›
        </button>
      </div>
      <ul
        className="strip"
        ref={strip}
        aria-label="All of them"
        onWheel={(e) => {
          e.currentTarget.scrollLeft += e.deltaY;
        }}
      >
        {cards.map((u) => (
          <li key={u.id}>
            <button
              type="button"
              className="chip"
              data-costume={u.id}
              data-element={u.attributes?.element}
              title={u.name}
              aria-label={u.name}
              aria-pressed={u === unit}
              onClick={() => {
                if (u === unit) show(unit);
                else onPick(u.id);
              }}
            >
              <Portrait unit={u} lazy />
            </button>
          </li>
        ))}
      </ul>
      <p className="unseen" role="status">
        {unit.name}, {index + 1} of {cards.length}
      </p>
    </div>
  );
}

/** Every costume as a cartridge: all of them in a grid, or one up close. A card in the address means up close. */
export function Gallery() {
  const { units, open } = useTeamdex();
  const { book } = usePlace();
  const { query, setQuery } = useQuery();
  const card = query.get('card');
  const by = query.get('sort');
  const search = query.toString();
  const groups = useMemo(() => {
    const now = new URLSearchParams(search);
    const found = units.filter(
      (u) =>
        passes(now, u) &&
        (!now.has('mine') || (now.get('mine') === 'yes') === u.mine) &&
        matches(now.get('q') ?? '', u.name),
    );
    return grouped(found, now.get('sort'));
  }, [units, search]);
  const cards = groups.flatMap(([, those]) => those);
  // Back in the grid, the one he looked at last is on the screen and has the focus.
  const last = useRef<string | null>(null);
  const wasClose = useRef(false);
  const grid = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const isBack = wasClose.current && card === null;
    wasClose.current = card !== null;
    if (card !== null) last.current = card;
    else if (isBack && last.current !== null) {
      const tile = grid.current?.querySelector<HTMLElement>(`[data-costume="${CSS.escape(last.current)}"]`);
      tile?.scrollIntoView({ block: 'center' });
      tile?.focus({ preventScroll: true });
    }
  }, [card]);
  const openPage = (unit: Unit) => {
    last.current = unit.id;
    open(`/characters/${unit.slug}?costume=${unit.id}`);
  };
  const pick = (id: string | null) => {
    setQuery({ card: id });
    // An open booklet goes along to the next cartridge.
    const unit = cards.find((u) => u.id === id);
    if (unit && book?.startsWith('/characters/')) openPage(unit);
  };
  return (
    <div
      className="app gallery"
      onKeyDown={(e) => {
        if (e.key === 'Backspace' && card !== null && !(e.target instanceof HTMLInputElement)) pick(null);
      }}
    >
      <div className="filters">
        <div className="choice" role="group" aria-label="View">
          <button
            type="button"
            aria-pressed={card === null}
            onClick={() => {
              pick(null);
            }}
          >
            Grid
          </button>
          <button
            type="button"
            aria-pressed={card !== null}
            disabled={cards.length === 0}
            onClick={() => {
              pick(card ?? cards.find((u) => u.id === last.current)?.id ?? cards[0]?.id ?? null);
            }}
          >
            Up close
          </button>
        </div>
        <SearchBox label="Name or costume" />
        <AttributeFilters />
        <MineFilter missing />
        <label>
          Sort{' '}
          <select
            value={by ?? 'character'}
            onChange={(e) => {
              setQuery({ sort: e.target.value === 'character' ? null : e.target.value });
            }}
          >
            {Object.entries(SORTS).map(([value, name]) => (
              <option key={value} value={value}>
                {name}
              </option>
            ))}
          </select>
        </label>
        {card === null && (
          <Choice
            name="size"
            label="Size"
            usual="m"
            options={[
              ['s', 'Small'],
              ['m', 'Medium'],
              ['l', 'Large'],
            ]}
          />
        )}
      </div>
      {card === null ? (
        <div ref={grid} className="minis-all">
          <p className="count">
            {cards.length} {cards.length === 1 ? 'costume' : 'costumes'} <ClearFilters />
          </p>
          {groups.map(([title, those]) => (
            <section key={title}>
              {title !== null && (
                <h3>
                  {title} <small className="muted">{those.length}</small>
                </h3>
              )}
              <ul className="minis" data-size={query.get('size') ?? 'm'}>
                {those.map((u) => (
                  <li key={u.id}>
                    <Mini
                      unit={u}
                      isOpen={book?.endsWith(`costume=${u.id}`) ?? false}
                      onClick={() => {
                        openPage(u);
                      }}
                    />
                  </li>
                ))}
              </ul>
            </section>
          ))}
          {cards.length === 0 && <p>No costume matches these filters.</p>}
        </div>
      ) : (
        <UpClose cards={cards} card={card} onPick={pick} onOpen={openPage} />
      )}
    </div>
  );
}
