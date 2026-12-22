import { useState, type Dispatch } from 'react';
import type { SavedTeam } from '../save.ts';
import type { Action } from '../state.ts';

interface Props {
  readonly teams: readonly SavedTeam[];
  readonly team: SavedTeam;
  readonly dispatch: Dispatch<Action>;
}

/** Which team is open, and what can be done with it. */
export function TeamBar({ teams, team, dispatch }: Props) {
  const [name, setName] = useState<string | null>(null);

  if (name !== null) {
    const finish = (keep: boolean) => {
      if (keep) dispatch({ type: 'rename-team', name });
      setName(null);
    };
    return (
      <form
        className="team-bar"
        onSubmit={(e) => {
          e.preventDefault();
          finish(true);
        }}
      >
        <input
          className="team-name"
          aria-label="Team name"
          maxLength={60}
          autoFocus
          value={name}
          onChange={(e) => {
            setName(e.target.value);
          }}
          onKeyDown={(e) => {
            if (e.key !== 'Escape') return;
            e.stopPropagation();
            finish(false);
          }}
        />
        <button type="submit" className="btn">
          Save name
        </button>
      </form>
    );
  }
  return (
    <div className="team-bar">
      <select
        className="team-name"
        aria-label="Team"
        value={team.id}
        onChange={(e) => {
          dispatch({ type: 'switch-team', id: e.target.value });
        }}
      >
        {teams.map((t) => (
          <option key={t.id} value={t.id}>
            {t.name}
          </option>
        ))}
      </select>
      <button
        type="button"
        className="btn"
        onClick={() => {
          setName(team.name);
        }}
      >
        Rename
      </button>
      <button
        type="button"
        className="btn"
        onClick={() => {
          dispatch({ type: 'new-team', id: crypto.randomUUID() });
        }}
      >
        New
      </button>
      <button
        type="button"
        className="btn"
        onClick={() => {
          dispatch({ type: 'delete-team' });
        }}
      >
        Delete
      </button>
    </div>
  );
}
