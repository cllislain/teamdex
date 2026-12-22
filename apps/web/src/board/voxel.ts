import * as THREE from 'three';

/** The side of one voxel, the same for names and bases. */
export const VOXEL = 0.0205;

type Rgb = readonly [number, number, number];

/** Five-by-seven letters: each row is two hex digits, a bit per pixel. */
const LETTERS: Readonly<Record<string, string>> = {
  A: '0E11111F111111',
  B: '1E11111E11111E',
  C: '0E11101010110E',
  D: '1E11111111111E',
  E: '1F10101E10101F',
  F: '1F10101E101010',
  G: '0E11101711110F',
  H: '1111111F111111',
  I: '0E04040404040E',
  J: '0702020202120C',
  K: '11121418141211',
  L: '1010101010101F',
  M: '111B1515111111',
  N: '11191513111111',
  O: '0E11111111110E',
  P: '1E11111E101010',
  Q: '0E11111115120D',
  R: '1E11111E141211',
  S: '0F10100E01011E',
  T: '1F040404040404',
  U: '1111111111110E',
  V: '11111111110A04',
  W: '11111115151B11',
  X: '11110A040A1111',
  Y: '11110A04040404',
  Z: '1F01020408101F',
  0: '0E11131519110E',
  1: '040C040404040E',
  2: '0E11010204081F',
  3: '1F02040201110E',
  4: '02060A121F0202',
  5: '1F101E0101110E',
  6: '0608101E11110E',
  7: '1F010204080808',
  8: '0E11110E11110E',
  9: '0E11110F01020C',
};

/** Rows of on/off pixels for a word, with the empty columns of each letter trimmed. */
export function word(text: string): boolean[][] {
  const rows: boolean[][] = Array.from({ length: 7 }, () => []);
  for (const letter of text.toUpperCase()) {
    if (letter === ' ' || letter === '-') for (const row of rows) row.push(false, false);
    const glyph = LETTERS[letter]?.match(/../g)?.map((pair) => parseInt(pair, 16));
    if (!glyph) continue;
    const columns = [16, 8, 4, 2, 1].filter((bit) => glyph.some((line) => (line & bit) !== 0));
    rows.forEach((row, y) => {
      if (row.length > 0) row.push(false);
      for (const bit of columns) row.push(((glyph[y] ?? 0) & bit) !== 0);
    });
  }
  return rows;
}

const rgb = (hex: string): Rgb => {
  const n = parseInt(hex.slice(1), 16);
  return [n >> 16, (n >> 8) & 255, n & 255];
};
const mix = (a: Rgb, b: Rgb, t: number): Rgb => [
  Math.round(a[0] + (b[0] - a[0]) * t),
  Math.round(a[1] + (b[1] - a[1]) * t),
  Math.round(a[2] + (b[2] - a[2]) * t),
];
/** A darker shade of a character's colour, for behind their portrait. */
export const shade = (hex: string): string => `rgb(${mix(rgb(hex), [18, 14, 26], 0.42).join(' ')})`;

/** A block of voxels. y = 0 is the bottom. */
class Grid {
  readonly w: number;
  readonly h: number;
  readonly d: number;
  /** 0 is empty; anything else is a packed colour. */
  private readonly cells: Uint32Array;

  constructor(w: number, h: number, d: number) {
    this.w = w;
    this.h = h;
    this.d = d;
    this.cells = new Uint32Array(w * h * d);
  }
  set(x: number, y: number, z: number, [r, g, b]: Rgb): void {
    this.cells[(z * this.h + y) * this.w + x] = 0x1000000 | (r << 16) | (g << 8) | b;
  }
  get(x: number, y: number, z: number): number {
    if (x < 0 || y < 0 || z < 0 || x >= this.w || y >= this.h || z >= this.d) return 0;
    return this.cells[(z * this.h + y) * this.w + x] ?? 0;
  }
}

type Corner = readonly [number, number, number];
interface Face {
  readonly normal: Corner;
  readonly corners: readonly Corner[];
}
/** The six sides of a voxel, corners counter-clockwise seen from outside. */
const FACES: readonly Face[] = [
  {
    normal: [1, 0, 0],
    corners: [
      [1, 0, 0],
      [1, 1, 0],
      [1, 1, 1],
      [1, 0, 1],
    ],
  },
  {
    normal: [-1, 0, 0],
    corners: [
      [0, 0, 0],
      [0, 0, 1],
      [0, 1, 1],
      [0, 1, 0],
    ],
  },
  {
    normal: [0, 1, 0],
    corners: [
      [0, 1, 0],
      [0, 1, 1],
      [1, 1, 1],
      [1, 1, 0],
    ],
  },
  {
    normal: [0, -1, 0],
    corners: [
      [0, 0, 0],
      [1, 0, 0],
      [1, 0, 1],
      [0, 0, 1],
    ],
  },
  {
    normal: [0, 0, 1],
    corners: [
      [0, 0, 1],
      [1, 0, 1],
      [1, 1, 1],
      [0, 1, 1],
    ],
  },
  {
    normal: [0, 0, -1],
    corners: [
      [0, 0, 0],
      [0, 1, 0],
      [1, 1, 0],
      [1, 0, 0],
    ],
  },
];

/** Only the outside faces, with a touch of variation per voxel so the grain shows. */
function toGeometry(grid: Grid): THREE.BufferGeometry {
  const position: number[] = [];
  const normal: number[] = [];
  const color: number[] = [];
  const index: number[] = [];
  const tone = new THREE.Color();
  for (let z = 0; z < grid.d; z++)
    for (let y = 0; y < grid.h; y++)
      for (let x = 0; x < grid.w; x++) {
        const cell = grid.get(x, y, z);
        if (cell === 0) continue;
        const grain = 1 + ((((x * 73) ^ (y * 151) ^ (z * 199)) % 7) - 3) * 0.012;
        const channel = (shift: number) => Math.min(1, (((cell >> shift) & 255) / 255) * grain);
        tone.setRGB(channel(16), channel(8), channel(0), THREE.SRGBColorSpace);
        for (const face of FACES) {
          const [nx, ny, nz] = face.normal;
          if (grid.get(x + nx, y + ny, z + nz) !== 0) continue;
          const first = position.length / 3;
          for (const [cx, cy, cz] of face.corners) {
            position.push((x + cx - grid.w / 2) * VOXEL, (y + cy) * VOXEL, (z + cz - grid.d / 2) * VOXEL);
            normal.push(nx, ny, nz);
            color.push(tone.r, tone.g, tone.b);
          }
          index.push(first, first + 1, first + 2, first, first + 2, first + 3);
        }
      }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
  geometry.setIndex(index);
  return geometry;
}

const WHITE: Rgb = [255, 255, 255];
const LETTER_SIDE: Rgb = [70, 88, 79];

/** The character's emblem in their colour, then the name in white. */
export function nameGeometry(
  name: string,
  emblem: readonly (readonly boolean[])[],
  tint: string,
): THREE.BufferGeometry {
  const letters = word(name);
  const start = (emblem[0]?.length ?? 0) + 2;
  const grid = new Grid(start + (letters[0]?.length ?? 0), 7, 3);
  const own = mix(rgb(tint), WHITE, 0.3);
  const pillar = (x: number, y: number, face: Rgb) => {
    for (let z = 0; z < 3; z++) grid.set(x, 6 - y, z, z < 2 ? LETTER_SIDE : face);
  };
  emblem.forEach((row, y) => {
    row.forEach((on, x) => {
      if (on) pillar(x, y, own);
    });
  });
  letters.forEach((row, y) => {
    row.forEach((on, x) => {
      if (on) pillar(start + x, y, WHITE);
    });
  });
  return toGeometry(grid);
}

export const BASE = { w: 46, d: 31 } as const;
const STUD: Rgb = [255, 204, 23];

/** The base, with its indicators built in: one yellow stud per SP on the left, the element's gem on the right. */
export function baseGeometry(tint: string, sp: number | null, gem: string | null): THREE.BufferGeometry {
  const { w, d } = BASE;
  const grid = new Grid(w, 5, d);
  const side = mix(rgb(tint), [10, 20, 16], 0.35);
  const top: Rgb = [38, 46, 42];
  for (let z = 0; z < d; z++)
    for (let x = 0; x < w; x++) {
      const corner = Math.max(0, 4 - x, x - (w - 5)) + Math.max(0, 4 - z, z - (d - 5));
      if (corner > 5) continue;
      const inside = x > 0 && z > 0 && x < w - 1 && z < d - 1 && corner < 5;
      for (let y = 0; y < 3; y++) grid.set(x, y, z, y === 2 && inside ? top : side);
    }
  for (let i = 0; i < Math.min(sp ?? 0, 6); i++) {
    const left = i > 4 ? 6 : 2;
    const back = i > 4 ? 14 : 14 - i * 3;
    for (let x = 0; x < 3; x++) for (let z = 0; z < 2; z++) grid.set(left + x, 3, back + z, STUD);
  }
  if (gem !== null) {
    const stone = rgb(gem);
    for (let x = -2; x < 3; x++)
      for (let z = -2; z < 3; z++) {
        const reach = Math.abs(x) + Math.abs(z);
        if (reach < 3) grid.set(41 + x, 3, 8 + z, mix(stone, [0, 0, 0], 0.2));
        if (reach < 2) grid.set(41 + x, 4, 8 + z, stone);
      }
  }
  return toGeometry(grid);
}
