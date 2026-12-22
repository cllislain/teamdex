import type { Dispatch } from 'react';
import { useAddress } from '../router.tsx';
import { currentTeam, type Action, type State } from '../state.ts';
import { BoardView } from '../ui/BoardView.tsx';
import { AttributeFilters, Choice, ClearFilters, passes, SearchBox } from '../ui/Filters.tsx';
import { ElementIcon, Portrait } from '../ui/Picture.tsx';
import { Ghost } from '../ui/Ghost.tsx';
import { TeamBar } from '../ui/TeamBar.tsx';
import { TeamPanel } from '../ui/TeamPanel.tsx';
import { useDrag, type Drag } from '../ui/useDrag.ts';
import { matches, spOf, type Unit } from '../units.ts';

interface Props {
  readonly state: State;
  readonly units: readonly Unit[];
  readonly byId: ReadonlyMap<string, Unit>;
  readonly dispatch: Dispatch<Action>;
}

/** What just went wrong, or what to do next. */
function Hint({ state, byId, dispatch }: Omit<Props, 'units'>) {
  const { note, carry } = state;
  const fix = note?.fix;
  const carried = carry === null ? undefined : byId.get(carry);
  if (note) {
    return (
      <>
        {note.text}{' '}
        {fix && (
          <button
            type="button"
            onClick={() => {
              dispatch({ type: 'place', unitId: fix.unitId, tile: fix.tile });
            }}
          >
            {fix.label}
          </button>
        )}
      </>
    );
  }
  if (carried) {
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
  return <span className="muted">Drag a costume onto the board, or click it and then a tile.</span>;
}

/** The costumes to choose from. */
function Pool({ state, units, drag, dispatch }: Omit<Props, 'byId'> & { drag: Drag }) {
  const { query } = useAddress();
  const { owned } = state.save;
  const mine = Object.keys(owned).length;
  const onTeam = new Set(currentTeam(state.save).slots.map((s) => s.unitId));
  const have = query.get('have') ?? (mine > 0 ? 'yes' : 'all');
  const found = units.filter(
    (u) =>
      (have === 'all' || u.id in owned) &&
      passes(query, u) &&
      matches(query.get('q') ?? '', `${u.character} ${u.costume}`),
  );
  return (
    <section className="pool" aria-labelledby="pool">
      <h2 id="pool">Costumes</h2>
      <div className="filters">
        <SearchBox query={query} label="Name or costume" />
        <Choice
          name="have"
          label="Which costumes"
          query={new URLSearchParams({ have })}
          options={[
            ['yes', `Owned ${mine}`],
            ['all', `All ${units.length}`],
          ]}
        />
        <AttributeFilters query={query} />
        <ClearFilters query={query} />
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
                <span className="art">
                  <Portrait unit={u} lazy />
                  {u.attributes && <ElementIcon element={u.attributes.element} />}
                </span>
                <span className="tile-name">{u.character}</span>
                <span className="tile-info">
                  <span>{u.costume}</span>
                  <span>{spOf(u, owned) ?? '?'}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      {found.length === 0 && <p className="muted">No costume matches. Try All, or clear the filters.</p>}
    </section>
  );
}

export function Teams({ state, units, byId, dispatch }: Props) {
  const { save } = state;
  const team = currentTeam(save);
  const drag = useDrag((unitId, tile) => {
    if (tile) dispatch({ type: 'place', unitId, tile });
    else if (team.slots.some((s) => s.unitId === unitId)) dispatch({ type: 'take-off', unitId });
  });
  const lifted = drag.dragging === null ? undefined : byId.get(drag.dragging);
  return (
    <main className={lifted ? 'is-dragging' : undefined}>
      <h1>Teams</h1>
      <TeamBar key={team.id} teams={save.teams} team={team} canUndo={state.past.length > 0} dispatch={dispatch} />
      <div className="team-layout">
        <div>
          <BoardView team={team} units={byId} carry={state.carry} drag={drag} dispatch={dispatch} />
          <div className="hint" role="status">
            <Hint state={state} byId={byId} dispatch={dispatch} />
          </div>
        </div>
        <Pool state={state} units={units} drag={drag} dispatch={dispatch} />
        <TeamPanel team={team} owned={save.owned} units={byId} dispatch={dispatch} />
      </div>
      {lifted && <Ghost unit={lifted} from={drag.from} />}
    </main>
  );
}
