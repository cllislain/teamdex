import { findMode } from '@teamdex/core';
import { brownDust2 as pack } from '@teamdex/game-brown-dust-2';
import { useEffect, useRef, useState } from 'react';
import { useTeamdex } from '../context.ts';
import { playTeam } from '../fighters.ts';
import { spotFor } from '../formation.ts';
import { leadOf } from '../lead.ts';
import type { SavedTeam, Slot } from '../save.ts';
import { short } from '../scene/short.ts';
import { runSlowly } from '../slowly.ts';
import { makeTeams } from '../team-maker.ts';

/** Finds the people who help the ones already on the team the most. Everyone on it keeps their tile. */
export function Fill({ team }: { team: SavedTeam }) {
  const { units, byId, save, dispatch, open } = useTeamdex();
  const [isBusy, setBusy] = useState(false);
  const stop = useRef<AbortController | null>(null);
  // Another team, or another change to this one, makes the answer useless.
  useEffect(
    () => () => {
      stop.current?.abort();
      setBusy(false);
    },
    [team],
  );
  const mode = findMode(pack, team.modeId);
  if (!mode) return null;
  if (team.slots.length === 0) {
    return (
      <button
        type="button"
        onClick={() => {
          open(team.modeId === 'standard' ? '/maker' : `/maker?mode=${team.modeId}`);
        }}
      >
        Make a team for me
      </button>
    );
  }
  const fill = async () => {
    setBusy(true);
    const signal = (stop.current = new AbortController()).signal;
    const start = pack.sharedResource?.start ?? 0;
    const fixed = team.slots.flatMap((s) => byId.get(s.unitId) ?? []);
    const lead = leadOf(team, byId);
    const hasList = Object.keys(save.owned).length > 0;
    const { teamSize: size, battlefield: field = { rows: 3, cols: 4 } } = mode;
    const made = await runSlowly(
      makeTeams(
        units.filter((u) => u.skill !== null && (!hasList || u.mine)),
        byId,
        save,
        start,
        { modeId: mode.id, size, field, lead: lead?.skill?.attack ? lead : null, fixed, damage: null, safe: true },
      ),
      () => undefined,
      signal,
    );
    if (!made) return;
    setBusy(false);
    const [best] = made;
    if (!best || best.slots.length <= team.slots.length) {
      dispatch({ type: 'say', text: 'Nobody else fits this team.' });
      return;
    }
    const taken: Slot[] = [...team.slots];
    const slots = best.slots.map(({ unitId }) => {
      const here = taken.find((s) => s.unitId === unitId);
      if (here) return here;
      const next = { unitId, ...spotFor(unitId, byId, taken, field) };
      taken.push(next);
      return next;
    });
    const names = slots.flatMap((s) => (team.slots.includes(s) ? [] : (byId.get(s.unitId)?.character ?? [])));
    const before = playTeam(team, byId, save, start).total;
    // Against one supporter alone, any team looks like a wonder.
    const from = before * 20 > best.total ? `goes from ${short(before)} to` : 'is';
    const say = `${names.join(', ')} ${names.length === 1 ? 'joins' : 'join'}. Damage ${from} ${short(best.total)}.`;
    dispatch({ type: 'slots', slots, held: best.held, say });
  };
  return (
    <button
      type="button"
      disabled={isBusy || team.slots.length >= mode.teamSize}
      title="Whoever helps them most, from your costumes"
      onClick={() => {
        void fill();
      }}
    >
      {isBusy ? 'Looking' : 'Fill the team'}
    </button>
  );
}
