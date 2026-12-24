import { picture } from '../edition.ts';
import { useState } from 'react';
import { useTeamdex } from '../context.ts';
import { leadOf } from '../lead.ts';
import type { SavedTeam } from '../save.ts';
import { PLACES, pictureAt, placeOf } from '../scene/places.ts';

/** Where a team lives: what its cartridge shows, and what the home screen turns into. */
export function PlacePicker({ team }: { team: SavedTeam }) {
  const { byId, dispatch } = useTeamdex();
  const [picking, setPicking] = useState(false);
  const lead = leadOf(team, byId);
  const now = placeOf(team.place, lead?.id, lead?.attributes?.element);
  return (
    <section className="places">
      <h3>Place</h3>
      <button
        type="button"
        className="place-now"
        aria-expanded={picking}
        onClick={() => {
          setPicking(!picking);
        }}
      >
        <img src={picture('place', pictureAt(now, 21))} alt="" />
        <span>
          <strong>{now.name}</strong>
          <small>{picking ? 'Close the list' : 'Change it'}</small>
        </span>
      </button>
      {picking && (
        <ul>
          {PLACES.map((p) => (
            <li key={p.id}>
              <button
                type="button"
                aria-pressed={p.id === now.id}
                onClick={() => {
                  dispatch({ type: 'place-team', place: p.id });
                }}
              >
                <img src={picture('place', pictureAt(p, 21))} alt="" loading="lazy" />
                {p.name}
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
