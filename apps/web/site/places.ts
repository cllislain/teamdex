/** Our own pictures of the places teams live in: flat layers, like cut paper. The PC shows the game's paintings instead. */
type Kind = 'village' | 'wood' | 'city' | 'hall' | 'room' | 'stage' | 'sea' | 'fair';
interface Look {
  readonly kind: Kind;
  /** From the top to the horizon. */
  readonly sky: readonly [string, string];
  /** Layers from far to near. */
  readonly far: string;
  readonly mid: string;
  readonly near: string;
  /** Lamps, windows, the sun. */
  readonly lamp: string;
}
const look = (kind: Kind, sky: Look['sky'], far: string, mid: string, near: string, lamp: string): Look => ({
  kind,
  sky,
  far,
  mid,
  near,
  lamp,
});

/** By the number the app asks for; see PLACES in src/scene/places.ts. */
const LOOKS: Readonly<Record<string, Look>> = {
  '1010': look('village', ['#16233f', '#4b6388'], '#5e769a', '#2c3d5e', '#141d31', '#ffc36b'),
  '1011': look('wood', ['#35506e', '#d9b9b4'], '#8d8aa0', '#7c4d5c', '#33283a', '#ffd9c2'),
  '1024': look('fair', ['#4aa3dc', '#d7f0f5'], '#8fc6d8', '#c8503f', '#284a63', '#ffe08a'),
  '1025': look('fair', ['#5a4a86', '#f2a06a'], '#a5708c', '#9c3b45', '#2b2445', '#ffd37a'),
  '1026': look('fair', ['#0f1634', '#3a3f78'], '#33407a', '#7a2f52', '#0d1129', '#ffca6e'),
  '1008': look('room', ['#8f6b43', '#d8b57d'], '#a57c4e', '#6b4427', '#2f1e14', '#fff0c4'),
  '1007': look('room', ['#7c4a33', '#dd8f55'], '#96603d', '#5b3222', '#281710', '#ffcf8a'),
  '1014': look('room', ['#2b2230', '#5b3b34'], '#4f3733', '#33211f', '#140e10', '#ffb45c'),
  '1020': look('room', ['#33201c', '#7a4028'], '#61382a', '#3c2019', '#180d0b', '#ff9a4d'),
  '1099': look('hall', ['#2a0d17', '#8c2a34'], '#7b2632', '#4a1522', '#1c0810', '#ffb27a'),
  '1100': look('hall', ['#191233', '#6a4c9c'], '#5b4390', '#33255c', '#120c26', '#d9c2ff'),
  '1043': look('wood', ['#0c3b46', '#4fb6a4'], '#2f8580', '#17555a', '#082a31', '#d8ffcf'),
  '1044': look('wood', ['#101a3c', '#4a6ea6'], '#38568c', '#1f325f', '#0b1329', '#dfe9ff'),
  '1097': look('wood', ['#4f8a5b', '#d3e6a6'], '#8cb878', '#4d8450', '#1f4530', '#fffbd0'),
  '1072': look('stage', ['#1b1140', '#7b3f9e'], '#5a3688', '#33205c', '#110a24', '#ffd6f2'),
  '1002': look('city', ['#130f2e', '#5a2f73'], '#46346f', '#271d48', '#0e0a1f', '#ff7ec2'),
  '1056': look('city', ['#0f1a2e', '#3f5b7f'], '#3b5377', '#1f304c', '#0b1322', '#ffd98a'),
  '1071': look('stage', ['#2e2a3a', '#b98a5c'], '#8a6a55', '#574347', '#211b26', '#ffe6b0'),
  '1031': look('room', ['#3d4a4a', '#a9a584'], '#76786a', '#4b4236', '#211c18', '#fdf3cc'),
  '1081': look('room', ['#28466e', '#9cc3dd'], '#5d8bb0', '#345579', '#14253c', '#eefaff'),
  '1064': look('hall', ['#9fb3c6', '#f3f1e8'], '#d3d9dc', '#a7b1bb', '#5e6b7a', '#ffffff'),
  '1029': look('hall', ['#1d2430', '#5c6a70'], '#56646b', '#333e47', '#12181f', '#c8f2ff'),
  '1108': look('hall', ['#08332c', '#3f9c7c'], '#348569', '#1a5545', '#07211c', '#e2ffd9'),
  '1059': look('wood', ['#2c1d3a', '#d9793f'], '#9a4d43', '#5a2c3a', '#1d1022', '#ffc169'),
  '1091': look('sea', ['#3aa0dd', '#d9f3f4'], '#7fc3d8', '#3f93b5', '#e8d6ae', '#fffbe0'),
  '1090': look('sea', ['#6a4d92', '#f7a978'], '#b77c98', '#7c5b93', '#5b3f5e', '#ffe0a3'),
  '1095': look('sea', ['#0e1838', '#3c5a92'], '#34508a', '#213664', '#111a33', '#e9f1ff'),
  '1077': look('village', ['#5cb0df', '#e6f3e4'], '#9ccbd0', '#c98d5c', '#5a4a4c', '#fff3c4'),
  '1004': look('city', ['#6db4e0', '#e3f1f2'], '#a9cbdc', '#6f93ad', '#334a5e', '#f6fbff'),
  '1005': look('city', ['#5e4f86', '#f4a273'], '#b27f8f', '#6f5077', '#2d2341', '#ffdf9a'),
  '1016': look('city', ['#0f1733', '#3c4a80'], '#38477c', '#212c55', '#0c1126', '#ffd77f'),
  '1051': look('sea', ['#e08a5a', '#fbe0b4'], '#cf8263', '#a34a3a', '#5d2a2b', '#fff2c8'),
};
export const PLACE_IDS = Object.keys(LOOKS);

const SIZE = 1024;
const HORIZON = 600;
const n = (x: number) => String(Math.round(x));
const times = (count: number, draw: (i: number) => string) => Array.from({ length: count }, (_, i) => draw(i)).join('');
const box = (x: number, y: number, w: number, h: number, fill: string, more = '') =>
  `<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" fill="${fill}"${more}/>`;
const shape = (fill: string, d: string, more = '') => `<path fill="${fill}" d="${d}"${more}/>`;
const disc = (x: number, y: number, r: number, fill: string, more = '') =>
  `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}" fill="${fill}"${more}/>`;

/** The same numbers for the same place every time, so a build changes nothing nobody changed. */
function dice(seed: string): (from: number, to: number) => number {
  let state = Number(seed) * 7919 + 17;
  return (from, to) => {
    state = (state * 48271) % 2147483647;
    return from + (state / 2147483647) * (to - from);
  };
}
type Roll = ReturnType<typeof dice>;

/** Rolling ground from the left edge to the right, filled down to the foot. */
function ridge(roll: Roll, y: number, high: number, steps: number, fill: string): string {
  let last = y - roll(0, high);
  let d = `M0 ${SIZE}V${n(last)}`;
  for (let i = 1; i <= steps; i++) {
    const [from, to] = [((i - 1) * SIZE) / steps, (i * SIZE) / steps];
    const next = y - roll(0, high);
    d += `C${n((from + to) / 2)} ${n(last)} ${n((from + to) / 2)} ${n(next)} ${n(to)} ${n(next)}`;
    last = next;
  }
  return shape(fill, `${d}V${SIZE}Z`);
}
/** Lies on water: a pale copy of the light above it. */
const shine = (x: number, y: number, w: number, lamp: string) =>
  times(7, (i) => {
    const wide = w * (1 - i * 0.1);
    return box(x - wide / 2, y + i * 52, wide, 8 + i * 2, lamp, ` rx="6" opacity="${(0.4 - i * 0.045).toFixed(2)}"`);
  });

function house(x: number, y: number, w: number, h: number, { near, mid, lamp }: Look): string {
  const eave = w * 0.18;
  const top = y - h;
  const windows = Math.max(1, Math.round(w / 70));
  const roof =
    `M${n(x - eave)} ${n(top)}Q${n(x + w * 0.2)} ${n(top - h * 0.15)} ${n(x + w / 2)} ${n(top - h * 0.75)}` +
    `Q${n(x + w * 0.8)} ${n(top - h * 0.15)} ${n(x + w + eave)} ${n(top)}Z`;
  return (
    box(x, top, w, h, near) +
    shape(mid, roof) +
    times(windows, (i) => box(x + ((i + 0.5) * w) / windows - 13, y - h * 0.68, 26, h * 0.36, lamp, ' rx="3"'))
  );
}

/** Buildings from the left edge to the right, with a gap where the street runs away. */
function skyline(roll: Roll, fill: string, lamp: string, taller: number, lit: number): string {
  let row = '';
  for (let x = -20; x < SIZE;) {
    const w = roll(60, 130);
    const low = Math.abs(x + w / 2 - 512) < 130 ? 0.42 : 1;
    const top = HORIZON + 40 - (roll(130, 330) + taller) * low;
    row += box(x, top, w, SIZE - top, fill);
    for (let y = top + 24; y < HORIZON; y += 34) {
      for (let wx = x + 14; wx < x + w - 18; wx += 26) {
        if (roll(0, 1) > 0.52) row += box(wx, y, 11, 16, lamp, ` opacity="${lit}"`);
      }
    }
    x += w + roll(2, 12);
  }
  return row;
}

function shelves(roll: Roll, x: number, { mid, near, lamp }: Look): string {
  return (
    box(x, 250, 150, 490, mid) +
    times(4, (r) => {
      let row = '';
      for (let at = x + 12; at < x + 128;) {
        const [w, h] = [roll(12, 22), roll(56, 84)];
        row += box(at, 350 + r * 110 - h, w, h, roll(0, 1) > 0.5 ? near : lamp, ' opacity=".7"');
        at += w + 3;
      }
      return row;
    })
  );
}

function tent(x: number, w: number, h: number, { mid, near, lamp }: Look): string {
  const [top, fifth, middle] = [680 - h, w / 5, x + w / 2];
  const edge = n(top + h * 0.45);
  const cloth = (from: number, to: number) =>
    `M${n(from)} ${edge}L${n(middle)} ${n(top)}L${n(to)} ${edge}V680H${n(from)}Z`;
  const door = `M${n(x + w * 0.4)} 680V${n(680 - h * 0.34)}Q${n(middle)} ${n(680 - h * 0.44)} ${n(x + w * 0.6)} ${n(680 - h * 0.34)}V680Z`;
  return (
    shape(mid, cloth(x, x + w)) +
    [1, 3].map((s) => shape(lamp, cloth(x + s * fifth, x + (s + 1) * fifth), ' opacity=".8"')).join('') +
    shape(near, door)
  );
}

const LAMPS = [150, 340, 512, 690, 880];
const DRAW: Readonly<Record<Kind, (l: Look, roll: Roll) => string>> = {
  village: (l, roll) =>
    disc(740, 210, 62, l.lamp, ' opacity=".9"') +
    ridge(roll, 520, 190, 5, l.far) +
    ridge(roll, 600, 90, 6, l.mid) +
    [60, 300, 590, 800].map((x, i) => house(x, 660 + (i % 2) * 14, roll(130, 200), roll(82, 120), l)).join('') +
    ridge(roll, 700, 24, 5, l.near) +
    shine(512, 760, 520, l.lamp),
  wood: (l, roll) =>
    disc(512, 380, 210, l.lamp, ' opacity=".16"') +
    disc(512, 380, 96, l.lamp, ' opacity=".55"') +
    ridge(roll, 560, 120, 6, l.far) +
    times(13, (i) => box(i * 82 + roll(-24, 24), 0, roll(14, 26), 640, l.far, ' opacity=".75"')) +
    ridge(roll, 640, 60, 5, l.mid) +
    times(8, (i) => {
      const x = i < 4 ? i * 86 : SIZE - (i - 4) * 86;
      const w = roll(34, 60);
      const trunk = `M${n(x - w / 2)} 0H${n(x + w / 2)}L${n(x + w * 0.8)} 720H${n(x - w * 0.8)}Z`;
      return shape(l.mid, trunk) + disc(x, roll(-10, 90), roll(90, 150), l.mid);
    }) +
    shine(512, 720, 380, l.lamp) +
    [0, 150, 874, SIZE].map((x) => disc(x, -10, 210, l.near)).join('') +
    shape(l.near, 'M0 1024V80Q90 300 70 640Q60 820 210 1024ZM1024 1024V80Q934 300 954 640Q964 820 814 1024Z'),
  city: (l, roll) =>
    disc(720, 230, 58, l.lamp, ' opacity=".85"') +
    skyline(roll, l.far, l.lamp, 130, 0.35) +
    skyline(roll, l.mid, l.lamp, 0, 0.8) +
    shape(l.near, `M0 1024V700L470 ${HORIZON + 40}H554L1024 700V1024Z`) +
    shine(512, 700, 300, l.lamp),
  hall: (l) =>
    disc(512, 430, 260, l.lamp, ' opacity=".18"') +
    shape(l.far, 'M330 720V400A182 182 0 0 1 694 400V720Z') +
    shape(l.lamp, 'M410 720V420A102 102 0 0 1 614 420V720Z', ' opacity=".75"') +
    times(4, (i) => {
      const [out, w, fill] = [330 - i * 105, 46 + i * 26, i < 2 ? l.far : l.mid];
      const pillar = (x: number) =>
        box(x, 0, w, 760 + i * 60, fill) +
        box(x - 9, 720 + i * 60, w + 18, 44, fill) +
        box(x - 9, 170 - i * 40, w + 18, 26, fill);
      return pillar(out - w) + pillar(SIZE - out);
    }) +
    shape(l.mid, 'M0 1024V880L380 720H644L1024 880V1024Z') +
    times(6, (i) => {
      const half = 120 + i * 62;
      return box(512 - half, 730 + i * 50, half * 2, 16 + i * 3, i % 2 === 0 ? l.near : l.far, ' opacity=".6"');
    }) +
    shape(l.near, 'M0 1024V0H70Q40 500 120 1024ZM1024 1024V0H954Q984 500 904 1024Z'),
  room: (l, roll) =>
    box(0, 0, SIZE, 740, l.far) +
    times(9, (i) => box(i * 128 - 6, 0, 12, 740, l.mid, ' opacity=".45"')) +
    [300, 560]
      .map(
        (x) =>
          box(x, 190, 190, 330, l.lamp, ' rx="95"') + box(x + 90, 190, 10, 330, l.mid) + box(x, 360, 190, 10, l.mid),
      )
      .join('') +
    shape(l.lamp, 'M300 520H750L900 1024H180Z', ' opacity=".16"') +
    shelves(roll, 60, l) +
    shelves(roll, 830, l) +
    box(0, 740, SIZE, 284, l.mid) +
    times(7, (i) => box(0, 770 + i * 40, SIZE, 5, l.near, ' opacity=".5"')) +
    shape(l.near, 'M340 800H690V826H664V960H640V826H390V960H366V826H340Z') +
    box(0, 0, SIZE, 74, l.near) +
    [230, 512, 790].map((x) => box(x - 3, 74, 6, 70, l.near) + disc(x, 160, 24, l.lamp)).join(''),
  stage: (l, roll) =>
    shape(l.far, 'M150 700V330Q512 170 874 330V700Z') +
    shape(l.mid, 'M240 700V390Q512 270 784 390V700Z') +
    LAMPS.map((x, i) => {
      const to = 512 + (i - 2) * 170;
      return shape(l.lamp, `M${x} 60L${to - 90} 700H${to + 90}Z`, ' opacity=".16"');
    }).join('') +
    box(0, 40, SIZE, 40, l.near) +
    LAMPS.map((x) => disc(x, 84, 20, l.lamp)).join('') +
    shape(l.near, 'M0 0H140Q190 360 60 720H0ZM1024 0H884Q834 360 964 720H1024Z') +
    box(90, 690, 844, 34, l.lamp, ' opacity=".7"') +
    box(60, 724, 904, 90, l.mid) +
    times(26, (i) => {
      const [x, y] = [i * 41 + roll(-8, 8), 880 + roll(0, 46)];
      return disc(x, y, 26, l.near) + box(x - 34, y + 20, 68, 180, l.near, ' rx="26"');
    }),
  sea: (l, roll) =>
    disc(560, 420, 170, l.lamp, ' opacity=".2"') +
    disc(560, 420, 92, l.lamp) +
    times(3, (i) => {
      const [x, y] = [roll(0, 820), 130 + i * 90];
      return (
        box(x, y, 210, 26, l.lamp, ' rx="13" opacity=".4"') +
        box(x + 50, y - 20, 110, 30, l.lamp, ' rx="15" opacity=".4"')
      );
    }) +
    shape(l.far, 'M0 620V400Q90 370 160 440T330 620ZM1024 620V330Q900 330 840 450T700 620Z') +
    box(0, HORIZON, SIZE, SIZE - HORIZON, l.mid) +
    shine(560, 624, 330, l.lamp) +
    ridge(roll, 940, 40, 4, l.near) +
    shape(l.near, 'M0 940V560Q60 580 90 700T180 960Z'),
  fair: (l, roll) =>
    ridge(roll, 560, 80, 5, l.far) +
    `<g fill="none" stroke="${l.far}" stroke-width="10"><circle cx="690" cy="350" r="190"/><circle cx="690" cy="350" r="150"/></g>` +
    times(12, (i) => {
      const [x, y] = [690 + Math.cos((i * Math.PI) / 6) * 190, 350 + Math.sin((i * Math.PI) / 6) * 190];
      return `<path d="M690 350L${n(x)} ${n(y)}" stroke="${l.far}" stroke-width="6"/>` + disc(x, y, 17, l.lamp);
    }) +
    shape(l.far, 'M690 350L600 640H630L690 400L750 640H780Z') +
    tent(40, 250, 300, l) +
    tent(330, 200, 240, l) +
    tent(780, 230, 260, l) +
    box(0, 676, SIZE, 348, l.near) +
    times(15, (i) => disc(i * 74, 96 + Math.sin(i * 0.9) * 26, 9, l.lamp)) +
    shine(560, 740, 560, l.lamp),
};

export function placePicture(id: string): string {
  const l = LOOKS[id];
  if (!l) throw new Error(`Nobody has drawn place ${id} yet: site/places.ts.`);
  const [top, foot] = l.sky;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE}" height="${SIZE}" viewBox="0 0 ${SIZE} ${SIZE}">` +
    `<linearGradient id="s" x2="0" y2="1"><stop stop-color="${top}"/><stop offset=".62" stop-color="${foot}"/></linearGradient>` +
    box(0, 0, SIZE, SIZE, 'url(#s)') +
    DRAW[l.kind](l, dice(id)) +
    '</svg>\n'
  );
}
