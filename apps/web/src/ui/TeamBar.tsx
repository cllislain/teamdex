import { brownDust2 as pack } from '@teamdex/game-brown-dust-2';
import { useState } from 'react';
import { useTeamdex } from '../context.ts';
import { useQuery } from '../router.tsx';
import type { SavedTeam } from '../save.ts';

interface Props {
  readonly teams: readonly SavedTeam[];
  readonly team: SavedTeam;
  readonly canUndo: boolean;
}

/** Which team is open, and what can be done with it. */
export function TeamBar({ teams, team, canUndo }: Props) {
  const { dispatch, open } = useTeamdex();
  const { query, setQuery } = useQuery();
  const [typed, setName] = useState<string | null>(null);
  // The menu on the shelf asks for a rename in the address.
  const name = typed ?? (query.has('rename') ? team.name : null);
  const stop = () => {
    setName(null);
    setQuery({ rename: null });
  };
  if (name !== null) {
    return (
      <form
        className="team-bar"
        onSubmit={(e) => {
          e.preventDefault();
          dispatch({ type: 'rename-team', name });
          stop();
        }}
      >
        <input
          className="team-name"
          aria-label="Team name"
          maxLength={60}
          autoFocus
          onFocus={(e) => {
            e.target.select();
          }}
          value={name}
          onChange={(e) => {
            setName(e.target.value);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Escape') stop();
          }}
        />
        <button type="submit">Save name</button>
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
      <select
        aria-label="Content"
        value={team.modeId}
        onChange={(e) => {
          dispatch({ type: 'mode', modeId: e.target.value });
        }}
      >
        {pack.modes.map((m) => (
          <option key={m.id} value={m.id}>
            {m.name} ({m.teamSize} units)
          </option>
        ))}
      </select>
      <button
        type="button"
        onClick={() => {
          dispatch({ type: 'new-team', id: crypto.randomUUID() });
        }}
      >
        New
      </button>
      <button
        type="button"
        onClick={() => {
          setName(team.name);
        }}
      >
        Rename
      </button>
      <button
        type="button"
        onClick={() => {
          dispatch({ type: 'copy-team', id: crypto.randomUUID() });
        }}
      >
        Copy
      </button>
      <button
        type="button"
        onClick={() => {
          dispatch({ type: 'delete-team' });
        }}
      >
        Delete
      </button>
      <button
        type="button"
        disabled={!canUndo}
        onClick={() => {
          dispatch({ type: 'undo' });
        }}
      >
        Undo
      </button>
      <button
        type="button"
        className="main"
        disabled={team.slots.length === 0}
        onClick={() => {
          open('/battle');
        }}
      >
        Fight
      </button>
    </div>
  );
}
