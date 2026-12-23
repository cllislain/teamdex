import type { Dispatch } from 'react';
import type { Save } from '../save.ts';
import { currentTeam, type Action } from '../state.ts';
import { saveFile } from '../save-file.ts';
import { pictureOf } from '../team-label.ts';
import { plain, type Unit } from '../units.ts';
import type { Item, MenuAt } from './Menu.tsx';

interface Tools {
  readonly save: Save;
  readonly dispatch: Dispatch<Action>;
  readonly open: (to: string) => void;
  readonly byId: ReadonlyMap<string, Unit>;
}
type Menu = Omit<MenuAt, 'x' | 'y'>;

/** What can be done with a costume, wherever its picture is. */
export function costumeMenu(unit: Unit, { save, dispatch, open }: Tools): Menu {
  const { owned, potentials, favourites } = save;
  const team = currentTeam(save);
  const level = Object.hasOwn(owned, unit.id) ? owned[unit.id] : undefined;
  const isOpen = potentials.includes(unit.id);
  const isFavourite = favourites.includes(unit.slug);
  const setLevel = (next: number | null): Item['run'] => {
    const { [unit.id]: _, ...rest } = owned;
    const part = { owned: next === null ? rest : { ...rest, [unit.id]: next } };
    const say = next === null ? `${unit.name} is not on your list any more.` : `${unit.name} is +${next} now.`;
    return () => {
      dispatch({ type: 'set', part, say });
    };
  };
  return {
    title: unit.name,
    items: [
      {
        name: 'Open the page',
        sign: 'characters',
        run: () => {
          open(`/characters/${unit.slug}?costume=${unit.id}`);
        },
      },
      team.slots.some((s) => s.unitId === unit.id)
        ? {
            name: `Take off ${team.name}`,
            sign: 'teams',
            run: () => {
              dispatch({ type: 'take-off', unitId: unit.id });
            },
          }
        : {
            name: `Add to ${team.name}`,
            sign: 'teams',
            run: () => {
              dispatch({ type: 'join', unitId: unit.id });
            },
          },
      ...(unit.skill?.attack
        ? [
            {
              name: 'Damage',
              sign: 'damage',
              run: () => {
                open(`/damage?unit=${unit.id}`);
              },
            } as const,
          ]
        : []),
      ...(level === undefined
        ? [{ name: 'Add to my list, +0', sign: 'mine', run: setLevel(0) } as const]
        : [
            ...(level < 5 ? [{ name: `Raise to +${level + 1}`, sign: 'up', run: setLevel(level + 1) } as const] : []),
            ...(level > 0 ? [{ name: `Lower to +${level - 1}`, sign: 'down', run: setLevel(level - 1) } as const] : []),
            {
              name: isOpen ? 'Mark potentials closed' : 'Mark potentials open',
              sign: 'skills',
              run: () => {
                const next = isOpen ? potentials.filter((id) => id !== unit.id) : [...potentials, unit.id];
                dispatch({
                  type: 'set',
                  part: { potentials: next },
                  say: `${unit.name} counts ${isOpen ? 'without' : 'with'} open potentials.`,
                });
              },
            } as const,
            { name: 'Remove from my list', sign: 'bin', run: setLevel(null) } as const,
          ]),
      {
        name: isFavourite ? 'Remove from favourites' : 'Add to favourites',
        sign: 'star',
        run: () => {
          dispatch({ type: 'favourite', slug: unit.slug });
        },
      },
    ],
  };
}

/** What can be done with a cartridge on the shelf. */
export function teamMenu(id: string, { save, dispatch, open, byId }: Tools): Menu {
  const at = save.teams.findIndex((t) => t.id === id);
  const team = save.teams[at];
  const pick = () => {
    dispatch({ type: 'switch-team', id });
  };
  const then = (to: string) => () => {
    pick();
    open(to);
  };
  const move = (by: -1 | 1) => () => {
    dispatch({ type: 'move-team', id, by });
  };
  return {
    title: team?.name ?? 'Team',
    items: [
      { name: 'Open team', sign: 'teams', run: then('/teams') },
      { name: 'Fight', sign: 'battle', run: then('/battle') },
      { name: 'Rename', sign: 'files', run: then('/teams?rename=yes') },
      {
        name: 'Make a copy',
        sign: 'gallery',
        run: () => {
          pick();
          dispatch({ type: 'copy-team', id: crypto.randomUUID() });
        },
      },
      ...(team && team.slots.length > 0
        ? [
            {
              name: 'Save as a picture',
              sign: 'down',
              run: () => {
                pictureOf(team, at + 1, byId)
                  .then((picture) => {
                    saveFile(picture, `${plain(team.name).replaceAll(' ', '-') || 'team'}.png`);
                  })
                  .catch(() => {
                    dispatch({ type: 'say', text: 'The picture could not be made.' });
                  });
              },
            } as const,
          ]
        : []),
      ...(at > 0 ? [{ name: 'Move left', sign: 'back', run: move(-1) } as const] : []),
      ...(at < save.teams.length - 1 ? [{ name: 'Move right', sign: 'next', run: move(1) } as const] : []),
      {
        name: 'Put in the bin',
        sign: 'bin',
        run: () => {
          dispatch({ type: 'delete-team', id });
        },
      },
    ],
  };
}
