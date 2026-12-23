import { brownDust2 as pack } from '@teamdex/game-brown-dust-2';
import { createPortal } from 'react-dom';
import { useTeamdex } from '../context.ts';
import { arrange } from '../formation.ts';
import { play } from '../desk/sound.ts';
import { useQuery } from '../router.tsx';
import type { SavedTeam } from '../save.ts';
import { currentTeam } from '../state.ts';
import { pictureOf } from '../team-label.ts';
import { BoardView } from '../ui/BoardView.tsx';
import { AttributeFilters, ClearFilters, MineFilter, passes, SearchBox } from '../ui/Filters.tsx';
import { ElementIcon, Portrait } from '../ui/Picture.tsx';
import { Fill } from '../ui/Fill.tsx';
import { Ghost } from '../ui/Ghost.tsx';
import { TeamBar } from '../ui/TeamBar.tsx';
import { TeamExtras, TeamPanel } from '../ui/TeamPanel.tsx';
import { useDrag, type Drag } from '../ui/useDrag.ts';
import { matches, spOf, type Unit } from '../units.ts';

/** What to do next. */
function Hint() {
  const { state, byId, dispatch } = useTeamdex();
  const carried = state.carry === null ? undefined : byId.get(state.carry);
  if (!carried)
    return (
      <span className="muted">
        Drag a costume onto the board, or double-click it to find it a place. Right-click for more.
      </span>
    );
  return (
    <>
      Pick a tile for {carried.name}.{' '}
      <button
        type="button"
        onClick={() => {
          dispatch({ type: 'dismiss' });
        }}
      >
        Cancel
      </button>
    </>
  );
}

/** The costumes to choose from. */
function Pool({ drag }: { drag: Drag }) {
  const { state, save, units, dispatch } = useTeamdex();
  const { query } = useQuery();
  // Whoever has a list picks from it, the strongest and the favourites first.
  const hasList = Object.keys(save.owned).length > 0;
  const onlyMine = hasList && query.get('mine') !== 'all';
  const rank = (u: Unit) => (save.favourites.includes(u.slug) ? 10 : 0) + (save.owned[u.id] ?? -1);
  const onTeam = new Set(currentTeam(save).slots.map((s) => s.unitId));
  const gives = pack.buffCategories.find((b) => b.id === query.get('gives'));
  const found = units.filter(
    (u) =>
      passes(query, u) &&
      (!onlyMine || u.mine) &&
      (!gives || u.skill?.gives?.includes(gives.id) === true) &&
      matches(query.get('q') ?? '', `${u.character} ${u.costume}`),
  );
  return (
    <section className="pool" aria-labelledby="pool">
      <h3 id="pool">{gives ? `Costumes that give ${gives.name}` : 'Costumes'}</h3>
      <div className="filters">
        <SearchBox label="Name or costume" />
        <AttributeFilters />
        <MineFilter usual />
        <ClearFilters />
      </div>
      <ul className="grid small-grid">
        {(hasList ? found.toSorted((a, b) => rank(b) - rank(a)) : found).map((u) => {
          const taken = onTeam.has(u.id);
          return (
            <li key={u.id}>
              <button
                type="button"
                className="tile"
                data-unit={u.id}
                data-costume={u.id}
                title={u.name}
                aria-label={`${u.name}${taken ? ', on the team' : ''}`}
                aria-pressed={state.carry === u.id}
                disabled={taken}
                onPointerDown={(e) => {
                  drag.start(e, u.id);
                }}
                onClick={() => {
                  dispatch({ type: 'pick-up', unitId: u.id });
                }}
                onDoubleClick={() => {
                  dispatch({ type: 'join', unitId: u.id });
                }}
              >
                <span className="art" data-element={u.attributes?.element}>
                  <Portrait unit={u} lazy />
                  {u.attributes && <ElementIcon element={u.attributes.element} />}
                </span>
                <span className="tile-name">{u.character}</span>
                <span className="tile-info">
                  <span>{u.costume}</span>
                  <span>{spOf(u) ?? '?'}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      {found.length === 0 && <p className="muted">No costume matches.</p>}
    </section>
  );
}

/** A team to paste into a chat. */
function asText(team: SavedTeam, units: ReadonlyMap<string, Unit>): string {
  const lines = team.slots.flatMap((s, i) => {
    const unit = units.get(s.unitId);
    if (!unit) return [];
    const waits = team.held.includes(unit.id) ? ', waits until turn 3' : '';
    return [
      `${i + 1}. ${unit.name} +${unit.level}, ${spOf(unit) ?? '?'} SP, row ${s.row + 1}, column ${s.col + 1}${waits}`,
    ];
  });
  return [`${team.name}. Row 1 is nearest to the enemy.`, ...lines].join('\n');
}

export function Teams() {
  const { state, save, byId, dispatch } = useTeamdex();
  const team = currentTeam(save);
  const drag = useDrag((unitId, tile) => {
    if (tile) {
      play('place');
      dispatch({ type: 'place', unitId, tile });
    } else if (team.slots.some((s) => s.unitId === unitId)) dispatch({ type: 'take-off', unitId });
  });
  const lifted = drag.dragging === null ? undefined : byId.get(drag.dragging);
  return (
    <div className={lifted ? 'app is-dragging' : 'app'}>
      <TeamBar key={team.id} teams={save.teams} team={team} canUndo={state.past.length > 0} />
      <div className="team-layout">
        <div className="field">
          <BoardView team={team} units={byId} carry={state.carry} drag={drag} dispatch={dispatch} />
          <div className="hint" role="status">
            <Hint />
          </div>
          <div className="row">
            <button
              type="button"
              disabled={team.slots.length === 0 || team.modeId !== 'standard'}
              title={team.modeId === 'standard' ? undefined : 'Only for the board of 3 by 4'}
              onClick={() => {
                const slots = arrange(
                  team.slots.map((s) => s.unitId),
                  byId,
                );
                dispatch({ type: 'slots', slots, say: 'Guards in front, attackers behind them, support at the back.' });
              }}
            >
              Arrange for me
            </button>
            <Fill team={team} />
            <button
              type="button"
              disabled={team.slots.length === 0}
              onClick={() => {
                void navigator.clipboard.writeText(asText(team, byId)).then(() => {
                  dispatch({ type: 'say', text: 'The team is copied as text.' });
                });
              }}
            >
              Copy as text
            </button>
            <button
              type="button"
              disabled={team.slots.length === 0}
              title="Both sides of its cartridge, to paste into a chat"
              onClick={() => {
                // Chrome wants the promise, not the picture, or it forgets that he clicked.
                const picture = pictureOf(team, save.teams.indexOf(team) + 1, byId);
                navigator.clipboard
                  .write([new ClipboardItem({ 'image/png': picture })])
                  .then(() => {
                    dispatch({ type: 'say', text: 'The team is copied as a picture.' });
                  })
                  .catch(() => {
                    dispatch({
                      type: 'say',
                      text: 'The picture could not be copied. Right-click the cartridge to save it.',
                    });
                  });
              }}
            >
              Copy as picture
            </button>
          </div>
        </div>
        <Pool drag={drag} />
        <TeamPanel team={team} />
        <TeamExtras team={team} />
      </div>
      {lifted && createPortal(<Ghost unit={lifted} from={drag.from} />, document.body)}
    </div>
  );
}
