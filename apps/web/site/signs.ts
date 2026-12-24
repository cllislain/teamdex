import type { Element } from '@teamdex/game-brown-dust-2';

/** Our own signs, on a 24 by 24 grid. The web edition shows these where the PC shows the game's. */
const ELEMENT: Readonly<Record<Element, readonly [colour: string, path: string]>> = {
  fire: [
    '#d9503b',
    'M13 2c1 4 5 5.500 5 11a6 6 0 0 1-12 0c0-2.400 1-4 2.400-5.400.2 1.700.9 2.700 2 3.200C10 7.500 11 4 13 2z',
  ],
  water: ['#3a86d1', 'M12 2c4 5.200 6.500 8.700 6.500 12.200a6.500 6.500 0 0 1-13 0C5.500 10.700 8 7.200 12 2z'],
  wind: [
    '#2f9b62',
    'M2 8h11.500a2.300 2.300 0 1 0-2.200-3H9a4.500 4.500 0 1 1 4.500 5.500H2zm0 4.200h15.200a4.200 4.200 0 1 1-4 5.500h2.500a1.900 1.900 0 1 0 1.500-3H2z',
  ],
  light: [
    '#dfa41f',
    'M12 7a5 5 0 1 1 0 10 5 5 0 0 1 0-10zM10.900 1.500h2.200v3.700h-2.200zm0 17.300h2.200v3.700h-2.200zM1.500 10.900h3.700v2.200H1.500zm17.300 0h3.700v2.200h-3.700zM3.800 5.400l1.600-1.600L8 6.400 6.400 8zM16 17.600l1.600-1.600 2.600 2.600-1.600 1.600zM16 6.400l2.600-2.600 1.600 1.600L17.600 8zM3.800 18.600 6.400 16 8 17.600l-2.600 2.600z',
  ],
  dark: ['#8a5bc4', 'M14.500 2.200A10 10 0 1 0 21.800 15 8.200 8.200 0 0 1 14.500 2.200z'],
};
const BUFF: Readonly<Record<string, string>> = {
  atk: 'M19 3v3.500L10.500 15l1.500 1.500-1.500 1.500-1.800-1.800L5.500 19.500 4 18l3.300-3.200L5.500 13 7 11.500 8.500 13 16 4.500z',
  matk: 'M12 3l2.200 6.300L20.500 12l-6.300 2.200L12 20.500l-2.200-6.300L3.500 12l6.300-2.700z',
  'crit-rate':
    'M12 4a8 8 0 1 1 0 16 8 8 0 0 1 0-16zm0 2.300a5.700 5.700 0 1 0 0 11.400 5.700 5.700 0 0 0 0-11.400zm0 3.200a2.500 2.500 0 1 1 0 5 2.500 2.500 0 0 1 0-5z',
  'crit-dmg':
    'M12 2l2 5.700 5.200-2.700-2.700 5.200L22 12l-5.500 1.800 2.700 5.200-5.200-2.700L12 22l-2-5.700L4.800 19l2.700-5.200L2 12l5.500-1.800L4.800 5 10 7.700z',
  vulnerability:
    'M11 3.300 9.600 9.800l-2.100 4 3 2.400-.8 4.300C6.400 18.700 4.500 15.900 4.500 12V5.500zM13 3.200l6.500 2.300V12c0 4.200-2.800 7.200-7.200 8.900l.9-5-3-2.500 2.200-3.600z',
  'property-dmg': 'M7 4h10l4 5.500L12 21 3 9.500zm1.200 2.200L6 9.200h4zm7.600 0L14 9.200h4zM12 6.500 10.500 9.200h3z',
  chain:
    'M9 7H7a5 5 0 0 0 0 10h2.500v-2.300H7a2.700 2.700 0 0 1 0-5.400h2zm6 0h2a5 5 0 0 1 0 10h-2.500v-2.300H17a2.700 2.700 0 0 0 0-5.400h-2zM8 10.900h8v2.200H8z',
  shred: 'M4.500 5 12 3l7.500 2v6.500h-3V7.200L12 6 7.500 7.200v4.300h-3zM10.500 9h3v6H17l-5 6-5-6h3.500z',
  'energy-guard': 'M12 2.800l7.800 2.700V12c0 4.500-3.300 7.700-7.800 9.300C7.500 19.700 4.200 16.500 4.200 12V5.500z',
  heal: 'M9.700 4h4.600v5.700H20v4.600h-5.700V20H9.700v-5.700H4V9.700h5.700z',
  sp: 'M13.500 2.500 5 13.500h5.500l-1 8L19 10h-6z',
};

const svg = (inside: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 24 24" fill-rule="evenodd">${inside}</svg>\n`;

export const elementSign = (element: Element): string => {
  const [colour, path] = ELEMENT[element];
  return svg(`<path fill="${colour}" d="${path}"/>`);
};
/** The same in white, for the foot of a cartridge. */
export const emblem = (element: Element): string => svg(`<path fill="#fff" d="${ELEMENT[element][1]}"/>`);
export function buffSign(id: string): string {
  const path = BUFF[id];
  if (path === undefined) throw new Error(`No sign is drawn for ${id} yet: site/signs.ts.`);
  return svg(
    `<circle cx="12" cy="12" r="12" fill="#1f6b43"/><g transform="translate(3.6 3.6) scale(.7)"><path fill="#fff" d="${path}"/></g>`,
  );
}
