import { brownDust2 as pack, ELEMENTS } from '@teamdex/game-brown-dust-2';
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { useTeamdex } from '../context.ts';
import { leadOf } from '../lead.ts';
import type { SavedTeam } from '../save.ts';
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

/** The console's home screen: every team is a cartridge on the shelf. */
export function Home({ slot, calm, flat, lit, seated, covered, shells }: Props) {
  const { save, byId, dispatch, open } = useTeamdex();
  const canvas = useRef<HTMLCanvasElement>(null);
  const shelf = useRef<HTMLUListElement>(null);
  const stage = useRef<HTMLDivElement>(null);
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

  // The chosen cartridge stays in sight on a long shelf.
  useLayoutEffect(() => {
    shelf.current
      ?.querySelector(`[data-team="${CSS.escape(team.id)}"]`)
      ?.scrollIntoView({ inline: 'center', block: 'nearest' });
  }, [team.id]);

  // ---- keys ----
  const at = save.teams.indexOf(team);
  useEffect(() => {
    if (seated || !lit) return;
    const key = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.altKey || e.metaKey) return;
      if (document.querySelector('.start, .context')) return;
      const by = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
      const next = by === undefined ? undefined : save.teams[at + by];
      if (!next) return;
      e.preventDefault();
      play('tick');
      dispatch({ type: 'switch-team', id: next.id });
      shelf.current?.querySelector<HTMLElement>(`[data-team="${CSS.escape(next.id)}"]`)?.focus({ preventScroll: true });
    };
    addEventListener('keydown', key);
    return () => {
      removeEventListener('keydown', key);
    };
  }, [seated, lit, save.teams, at, dispatch]);

  const sp = turnOne(pack, byId, team, (id) => {
    const unit = byId.get(id);
    return unit ? spOf(unit) : null;
  });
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
              <ol className="party">
                {team.slots.map((s, i) => {
                  const unit = byId.get(s.unitId);
                  return (
                    unit && (
                      <li key={s.unitId}>
                        <span className="art" data-element={unit.attributes?.element}>
                          <Portrait unit={unit} />
                          <b>{i + 1}</b>
                        </span>
                        {unit.character}
                      </li>
                    )
                  );
                })}
              </ol>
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
            </p>
          </section>
          <div className="stage" ref={stage}>
            {!is3d && leader && <Portrait unit={leader} />}
          </div>
          <ul className="shelf" ref={shelf} aria-label="Shelf">
            {save.teams.map((t) => {
              const { lead, element } = describe(t, byId);
              return (
                <li key={t.id}>
                  <button
                    type="button"
                    data-team={t.id}
                    data-element={element}
                    aria-pressed={t.id === team.id}
                    onPointerEnter={() => scene?.setHot(t.id)}
                    onPointerLeave={() => scene?.setHot(null)}
                    onClick={() => {
                      if (t.id === team.id) {
                        open('/teams');
                        return;
                      }
                      play('tick');
                      dispatch({ type: 'switch-team', id: t.id });
                    }}
                  >
                    {!is3d && lead && <Portrait unit={lead} />}
                    <span>{t.name}</span>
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
        </>
      )}
    </div>
  );
}
