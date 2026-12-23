import { brownDust2 as pack } from '@teamdex/game-brown-dust-2';
import { createPortal } from 'react-dom';
import { useTeamdex } from '../context.ts';
import { play } from '../desk/sound.ts';
import { useQuery } from '../router.tsx';
import { currentTeam } from '../state.ts';
import { BoardView } from '../ui/BoardView.tsx';
import { AttributeFilters, ClearFilters, MineFilter, passes, SearchBox } from '../ui/Filters.tsx';
import { ElementIcon, Portrait } from '../ui/Picture.tsx';
import { Ghost } from '../ui/Ghost.tsx';
import { TeamBar } from '../ui/TeamBar.tsx';
import { TeamExtras, TeamPanel } from '../ui/TeamPanel.tsx';
import { useDrag, type Drag } from '../ui/useDrag.ts';
import { matches, spOf } from '../units.ts';

/** What to do next. */
function Hint() {
  const { state, byId, dispatch } = useTeamdex();
  const carried = state.carry === null ? undefined : byId.get(state.carry);
  if (!carried) return <span className="muted">Drag a costume onto the board, or click it and then a tile.</span>;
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
  const onTeam = new Set(currentTeam(save).slots.map((s) => s.unitId));
  const gives = pack.buffCategories.find((b) => b.id === query.get('gives'));
  const found = units.filter(
    (u) =>
      passes(query, u) &&
      (!query.has('mine') || u.id in save.owned) &&
      (!gives || u.skill?.gives?.includes(gives.id) === true) &&
      matches(query.get('q') ?? '', `${u.character} ${u.costume}`),
  );
  return (
    <section className="pool" aria-labelledby="pool">
      <h3 id="pool">{gives ? `Costumes that give ${gives.name}` : 'Costumes'}</h3>
      <div className="filters">
        <SearchBox label="Name or costume" />
        <AttributeFilters />
        <MineFilter />
        <ClearFilters />
      </div>
      <ul className="grid small-grid">
        {found.map((u) => {
          const taken = onTeam.has(u.id);
          return (
            <li key={u.id}>
              <button
                type="button"
                className="tile"
                data-unit={u.id}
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
        </div>
        <Pool drag={drag} />
        <TeamPanel team={team} />
        <TeamExtras team={team} />
      </div>
      {lifted && createPortal(<Ghost unit={lifted} from={drag.from} />, document.body)}
    </div>
  );
}
