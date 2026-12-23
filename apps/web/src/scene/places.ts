import type { Element } from '@teamdex/game-brown-dust-2';

export type Weather = 'none' | 'snow' | 'rain' | 'embers' | 'fireflies' | 'dust' | 'petals';
export interface Place {
  readonly id: string;
  readonly name: string;
  /** Picture ids. Three of them are day, sunset and night. */
  readonly pictures: readonly [string] | readonly [day: string, sunset: string, night: string];
  readonly weather: Weather;
  /** Where the picture runs away to, from the left and from the top. */
  readonly far: readonly [number, number];
  /** How much of it, from the bottom, mirrors like water. */
  readonly water: number;
}
const place = (
  id: string,
  name: string,
  pictures: Place['pictures'],
  weather: Weather,
  far: Place['far'] = [0.5, 0.45],
  water = 0,
): Place => ({ id, name, pictures, weather, far, water });

/** Where a team can live. All of them are places from the game. */
export const PLACES: readonly [Place, ...Place[]] = [
  place('inn', 'Snowy inn', ['1010'], 'snow', [0.5, 0.42], 0.3),
  place('spring', 'Hot spring', ['1011'], 'petals', [0.5, 0.45], 0.4),
  place('carnival', 'Carnival', ['1024', '1025', '1026'], 'none', [0.45, 0.45], 0.32),
  place('tavern', 'Tavern', ['1008', '1007', '1014'], 'dust'),
  place('hearth', 'Old kitchen', ['1020'], 'embers'),
  place('archive', 'Crimson archive', ['1099'], 'embers', [0.5, 0.42]),
  place('throne', 'Violet stairs', ['1100'], 'dust', [0.5, 0.4]),
  place('forest', 'Forest spring', ['1043'], 'fireflies', [0.5, 0.45], 0.4),
  place('moonwood', 'Moonlit wood', ['1044'], 'fireflies', [0.45, 0.45], 0.4),
  place('bamboo', 'Bamboo path', ['1097'], 'dust', [0.5, 0.5]),
  place('stage', 'Concert stage', ['1072'], 'dust', [0.5, 0.5], 0.25),
  place('neon', 'Neon street', ['1002'], 'rain', [0.52, 0.45], 0.32),
  place('skyline', 'Skyline', ['1056'], 'rain', [0.55, 0.35], 0.3),
  place('arena', 'Arena', ['1071'], 'dust', [0.5, 0.45], 0.3),
  place('study', 'Study', ['1031'], 'dust'),
  place('atelier', 'Blue atelier', ['1081'], 'dust'),
  place('hall', 'White hall', ['1064'], 'dust'),
  place('altar', 'Old altar', ['1029'], 'dust', [0.5, 0.55]),
  place('emerald', 'Emerald stairs', ['1108'], 'dust', [0.45, 0.5]),
  place('pumpkin', 'Pumpkin tree', ['1059'], 'fireflies', [0.35, 0.5]),
  place('pool', 'Poolside', ['1091', '1090', '1095'], 'none', [0.5, 0.45], 0.35),
  place('square', 'Town square', ['1077'], 'petals', [0.5, 0.45]),
  place('crossing', 'City crossing', ['1004', '1005', '1016'], 'none', [0.5, 0.5]),
  place('coast', 'Red cliffs', ['1051'], 'none', [0.6, 0.45], 0.3),
];
const byId = new Map(PLACES.map((p) => [p.id, p]));

/** Homes for the teams the owner plays most, by the costume the team works for. */
const HOMES: Readonly<Record<string, string>> = {
  'valze-dominant-santa': 'inn',
  'valze-night-of-betrayal': 'archive',
  'tyr-starlight-guardian': 'moonwood',
  'loen-celebrity-bunny': 'stage',
};
const BY_ELEMENT: Readonly<Record<Element, readonly string[]>> = {
  fire: ['hearth', 'coast', 'tavern', 'pumpkin'],
  water: ['spring', 'neon', 'atelier', 'pool'],
  wind: ['forest', 'bamboo', 'emerald', 'moonwood'],
  light: ['hall', 'carnival', 'square', 'stage'],
  dark: ['throne', 'archive', 'skyline', 'altar'],
};

/** The place a team chose, or one that suits whoever it works for. */
export function placeOf(chosen: string | undefined, lead: string | undefined, element: Element | undefined): Place {
  const some = BY_ELEMENT[element ?? 'light'];
  const sum = (lead ?? '').split('-').reduce((n, word) => n + word.length * 7 + word.charCodeAt(0), 0);
  const id = [chosen, HOMES[lead ?? ''], some[sum % some.length], 'carnival'].find((x) => byId.has(x ?? ''));
  return byId.get(id ?? '') ?? PLACES[0];
}

/** The picture for this hour: day from 6, sunset from 16, night from 19. */
export function pictureAt({ pictures }: Place, hour: number): string {
  const [day, sunset, night] = pictures;
  if (hour >= 6 && hour < 16) return day;
  return (hour >= 16 && hour < 19 ? sunset : night) ?? day;
}
