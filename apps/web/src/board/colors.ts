/** The 3D board's colours. CSS cannot reach into WebGL, so they live here, one set per theme. */
export interface BoardColors {
  readonly mat: string;
  readonly matAlt: string;
  readonly matEdge: string;
  readonly line: string;
  readonly print: string;
  readonly cord: string;
  readonly surroundings: number;
  readonly lamp: number;
  readonly lampTone: string;
}

export const BOARD_COLORS: Readonly<Record<'light' | 'dark', BoardColors>> = {
  light: {
    mat: '#2c7a5e',
    matAlt: '#297256',
    matEdge: '#1c5843',
    line: 'rgba(255,255,255,.5)',
    print: '#e4f4ec',
    cord: '#ffc400',
    surroundings: 1,
    lamp: 1.5,
    lampTone: '#fffdf6',
  },
  dark: {
    mat: '#1c5441',
    matAlt: '#194c3b',
    matEdge: '#0e3226',
    line: 'rgba(255,255,255,.34)',
    print: '#c9e4d8',
    cord: '#f2b900',
    surroundings: 0.62,
    lamp: 1.25,
    lampTone: '#ffe6bd',
  },
};
