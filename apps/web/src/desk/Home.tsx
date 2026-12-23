import { findMode } from '@teamdex/core';
import { brownDust2 as pack, ELEMENTS } from '@teamdex/game-brown-dust-2';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { useTeamdex } from '../context.ts';
import { leadOf } from '../lead.ts';
import type { SavedTeam } from '../save.ts';
import { Link, PlaceContext } from '../router.tsx';
import type { Back } from '../scene/cartridge.ts';
import type { HomeScene, HomeTeam, Spots } from '../scene/home.ts';
import { pictureAt, placeOf } from '../scene/places.ts';
import { currentTeam } from '../state.ts';
import { turnOne } from '../team-rules.ts';
import { Buffs } from '../ui/Buffs.tsx';
import { Portrait } from '../ui/Picture.tsx';
import { spOf, type Unit } from '../units.ts';
import { play } from './sound.ts';
import { useMinute } from './useDesk.ts';

interface Props {
  /** The hole in the console the cartridge goes into. */
  readonly slot: RefObject<HTMLElement | null>;
  readonly calm: boolean;
  readonly flat: boolean;
  readonly lit: boolean;
  /** A window is open, so the cartridge is in the slot. */
  readonly seated: boolean;
  /** A window hides all of it. */
  readonly covered: boolean;
  readonly shells: Readonly<Record<string, string>>;
}

function describe(team: SavedTeam, units: ReadonlyMap<string, Unit>) {
  const lead = leadOf(team, units);
  const element = lead?.attributes?.element;
  return { lead, element, place: placeOf(team.place, lead?.id, element) };
}

/** Where everybody stands and when they act, for the back of the cartridge. */
function backOf(team: SavedTeam, units: ReadonlyMap<string, Unit>): Back {
  const { rows, cols } = findMode(pack, team.modeId)?.battlefield ?? { rows: 3, cols: 4 };
  const acting = team.slots.filter((s) => !team.held.includes(s.unitId));
  const sp = turnOneOf(team, units);
  return {
    rows,
    cols,
    foot: `${sp.spent} of ${sp.start} SP on turn 1`,
    members: team.slots.flatMap((slot) => {
      const unit = units.get(slot.unitId);
      if (!unit) return [];
      const { row, col } = slot;
      const cost = `${spOf(unit) ?? '?'} SP`;
      return [{ row, col, turn: acting.indexOf(slot) + 1, name: unit.character, cost, portrait: unit.portrait }];
    }),
  };
}
const turnOneOf = (team: SavedTeam, units: ReadonlyMap<string, Unit>) =>
  turnOne(pack, units, team, (id) => {
    const unit = units.get(id);
    return unit ? spOf(unit) : null;
  });

/** The back of the cartridge as a page: read aloud with 3D, and shown without it. */
const Formation = ({ back: { rows, cols, members }, hidden }: { back: Back; hidden: boolean }) => (
  <ol
    className={hidden ? 'formation unseen' : 'formation'}
    aria-label="Formation"
    style={{ gridTemplate: `repeat(${rows}, minmax(0, 1fr)) / repeat(${cols}, minmax(0, 1fr))` }}
  >
    {!hidden &&
      Array.from({ length: rows * cols }, (_, i) => (
        <li
          key={`free ${i}`}
          className="free"
          style={{ gridArea: `${Math.floor(i / cols) + 1} / ${(i % cols) + 1}` }}
          aria-hidden="true"
        />
      ))}
    {members.map((m) => (
      <li key={m.name} style={{ gridArea: `${m.row + 1} / ${m.col + 1}` }}>
        {!hidden && m.portrait !== null && <img src={m.portrait} alt="" />}
        <b>{m.turn > 0 ? m.turn : '–'}</b>
        <span className="unseen">
          {m.name}, row {m.row + 1} from the enemy, column {m.col + 1}
        </span>
      </li>
    ))}
  </ol>
);

/** The console's home screen: the open team's cartridge on show, the others on the shelf. */
export function Home({ slot, calm, flat, lit, seated, covered, shells }: Props) {
  const { save, byId, dispatch, open } = useTeamdex();
  const canvas = useRef<HTMLCanvasElement>(null);
  const shelf = useRef<HTMLUListElement>(null);
  const stage = useRef<HTMLButtonElement>(null);
  const main = useRef<HTMLButtonElement>(null);
  const [turned, setTurned] = useState<string | null>(null);
  const [scene, setScene] = useState<HomeScene | null>(null);
  const [broken, setBroken] = useState(false);
  const team = currentTeam(save);
  const hour = useMinute().getHours();

  const teams = useMemo(
    () =>
      save.teams.map((t): HomeTeam => {
        const { lead, element, place } = describe(t, byId);
        const magic = lead?.attributes?.damage === 'magic';
        return {
          id: t.id,
          back: backOf(t, byId),
          label: {
            title: t.name,
            line: lead ? `${lead.character}, ${magic ? 'magic' : 'physical'}` : 'Empty',
            print: `TEAM PACK ${save.teams.indexOf(t) + 1}`,
            shell: shells[element ?? 'steel'] ?? '',
            place: `/pictures/place/${pictureAt(place, 21)}.png`,
            portrait: lead?.portrait ?? null,
            emblem: element ? `/pictures/emblem/${ELEMENTS[element].emblem}.png` : null,
          },
        };
      }),
    [save.teams, byId, shells],
  );
  const { place, lead: leader } = describe(team, byId);
  const url = `/pictures/place/${pictureAt(place, hour)}.png`;

  // ---- the 3D part ----
  useEffect(() => {
    if (flat) return;
    let made: HomeScene | null = null;
    let gone = false;
    const spots = (): Spots => ({
      stage: stage.current?.getBoundingClientRect() ?? null,
      slot: slot.current?.getBoundingClientRect() ?? null,
      shelf: new Map(
        [...(shelf.current?.querySelectorAll<HTMLElement>('[data-team]') ?? [])].map((e) => [
          e.dataset.team ?? '',
          e.getBoundingClientRect(),
        ]),
      ),
    });
    const fonts = ['60px "Dela Gothic One"', '600 30px "Reddit Sans Variable"'].map((f) => document.fonts.load(f));
    void Promise.all([import('../scene/home.ts'), ...fonts])
      .then(([module]) => {
        if (gone || !canvas.current) return;
        made = new module.HomeScene(canvas.current, spots, () => {
          play('place');
        });
        setScene(made);
      })
      .catch((error: unknown) => {
        console.warn('The 3D shelf is off:', error);
        setBroken(true);
      });
    return () => {
      gone = true;
      made?.dispose();
      setScene(null);
    };
  }, [flat, slot]);
  useEffect(() => {
    scene?.setCalm(calm);
  }, [scene, calm]);
  useEffect(() => {
    scene?.setLit(lit);
    if (lit) scene?.setTeams(teams, team.id);
  }, [scene, lit, teams, team.id]);
  const first = useRef(true);
  useEffect(() => {
    scene?.go(place, url, first.current || calm);
    if (scene) first.current = false;
  }, [scene, place, url, calm]);
  useEffect(() => {
    scene?.setSeated(seated);
  }, [scene, seated]);
  useEffect(() => {
    scene?.setCovered(covered);
  }, [scene, covered]);
  useEffect(() => {
    if (!scene) return;
    const move = (e: PointerEvent) => {
      scene.point(e.clientX, e.clientY);
    };
    addEventListener('pointermove', move, { passive: true });
    return () => {
      removeEventListener('pointermove', move);
    };
  }, [scene]);

  const at = save.teams.indexOf(team);
  const isTurned = turned === team.id && team.slots.length > 0;
  useEffect(() => {
    scene?.setTurned(isTurned);
  }, [scene, isTurned]);
  const turn = useCallback(() => {
    play('tick');
    setTurned((t) => (t === team.id ? null : team.id));
  }, [team.id]);

  // Whoever chooses with the keyboard can go on with Enter. The next cartridge stays in sight on a long shelf.
  const byKey = useRef(false);
  const nextId = save.teams[(at + 1) % save.teams.length]?.id ?? '';
  useLayoutEffect(() => {
    shelf.current
      ?.querySelector(`[data-team="${CSS.escape(nextId)}"]`)
      ?.scrollIntoView({ inline: 'center', block: 'nearest' });
    if (byKey.current) main.current?.focus({ preventScroll: true });
    byKey.current = false;
  }, [team.id, nextId]);
  const choose = useCallback(
    (id: string, keyboard: boolean) => {
      play('tick');
      byKey.current = keyboard;
      dispatch({ type: 'switch-team', id });
    },
    [dispatch],
  );

  // ---- keys ----
  useEffect(() => {
    if (seated || !lit) return;
    const key = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.altKey || e.metaKey || document.querySelector('.start, .context')) return;
      const by = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
      const { teams: all } = save;
      const next = by === undefined ? undefined : all[(at + by + all.length) % all.length];
      if (next && next !== team) choose(next.id, true);
      else if (e.key === 'Enter' && e.target === document.body) open('/teams');
      else if (e.key.toLowerCase() === 'f' && team.slots.length > 0) open('/battle');
      else if (e.key.toLowerCase() === 'r' && team.slots.length > 0) turn();
      else return;
      e.preventDefault();
    };
    addEventListener('keydown', key);
    return () => {
      removeEventListener('keydown', key);
    };
  }, [seated, lit, save, at, team, choose, open, turn]);

  const sp = turnOneOf(team, byId);
  const back = backOf(team, byId);
  const gives = [...new Set(team.slots.flatMap((s) => byId.get(s.unitId)?.skill?.gives ?? []))];
  const is3d = !flat && !broken;
  return (
    <div className={is3d ? 'home' : 'home flat'} data-seated={seated} data-lit={lit}>
      {is3d ? (
        <canvas ref={canvas} className={scene ? 'backdrop ready' : 'backdrop'} aria-hidden="true" />
      ) : (
        <img className="backdrop ready" src={url} alt="" />
      )}
      {!is3d && <div className="scrim" aria-hidden="true" />}
      {lit && (
        <>
          <section className="feature" key={team.id} aria-label="This team">
            <h2>{team.name}</h2>
            {team.slots.length > 0 ? (
              <PlaceContext value={{ to: '/', navigate: open, open }}>
                <ol className="party">
                  {team.slots.map((s, i) => {
                    const unit = byId.get(s.unitId);
                    return (
                      unit && (
                        <li key={s.unitId}>
                          <Link to={`/characters/${unit.slug}?costume=${unit.id}`} title={unit.name}>
                            <span className="art" data-element={unit.attributes?.element}>
                              <Portrait unit={unit} />
                              <b>{i + 1}</b>
                            </span>
                            {unit.character}
                          </Link>
                        </li>
                      )
                    );
                  })}
                </ol>
              </PlaceContext>
            ) : (
              <p>Nobody on it yet.</p>
            )}
            {team.slots.length > 0 && (
              <p className="facts">
                <Buffs ids={gives} />
                <span>
                  {sp.spent} of {sp.start} SP on turn 1{sp.short > 0 ? `, ${sp.short} short` : ''}
                </span>
              </p>
            )}
            <p className="acts">
              <button
                ref={main}
                type="button"
                className="main"
                onClick={() => {
                  open('/teams');
                }}
              >
                {team.slots.length > 0 ? 'Open team' : 'Build team'}
              </button>
              {team.slots.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    open('/battle');
                  }}
                >
                  Fight
                </button>
              )}
              {team.slots.length > 0 && (
                <button type="button" aria-pressed={isTurned} onClick={turn}>
                  Formation
                </button>
              )}
            </p>
          </section>
          <div className="stage" data-team={team.id}>
            <button
              ref={stage}
              type="button"
              aria-label="Turn the cartridge over"
              aria-pressed={isTurned}
              disabled={team.slots.length === 0}
              onClick={turn}
            >
              {!is3d && !isTurned && leader && <Portrait unit={leader} />}
            </button>
            {isTurned && <Formation back={back} hidden={is3d} />}
          </div>
          <ul className="shelf" ref={shelf} aria-label="Shelf">
            {save.teams.map((t) => {
              // The open one is on show, so it is not on the shelf.
              if (t === team) return null;
              const { lead, element } = describe(t, byId);
              return (
                <li key={t.id}>
                  <button
                    type="button"
                    data-team={t.id}
                    data-element={element}
                    onPointerEnter={() => scene?.setHot(t.id)}
                    onPointerLeave={() => scene?.setHot(null)}
                    onClick={(e) => {
                      choose(t.id, e.detail === 0);
                    }}
                  >
                    {!is3d && lead && <Portrait unit={lead} />}
                    <span key={team.id}>{t.name}</span>
                  </button>
                </li>
              );
            })}
            <li>
              <button
                type="button"
                className="blank"
                onClick={() => {
                  dispatch({ type: 'new-team', id: crypto.randomUUID() });
                  open('/teams');
                }}
              >
                <i aria-hidden="true" />
                <span>New team</span>
              </button>
            </li>
          </ul>
          <p className="keys" aria-hidden="true">
            {save.teams.length > 1 && (
              <span>
                <kbd>←</kbd>
                <kbd>→</kbd> Choose
              </span>
            )}
            <span>
              <kbd>Enter</kbd> Open
            </span>
            {team.slots.length > 0 && (
              <>
                <span>
                  <kbd>F</kbd> Fight
                </span>
                <span>
                  <kbd>R</kbd> Turn over
                </span>
              </>
            )}
          </p>
        </>
      )}
    </div>
  );
}
