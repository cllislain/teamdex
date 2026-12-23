import {
  CanvasTexture,
  Color,
  ExtrudeGeometry,
  Group,
  Mesh,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  Shape,
  SRGBColorSpace,
  type Object3D,
} from 'three';
import { Keep } from './keep.ts';

export interface Label {
  readonly title: string;
  /** A short line under the title. */
  readonly line: string;
  /** The small print at the top. */
  readonly print: string;
  /** The plastic. */
  readonly shell: string;
  readonly place: string | null;
  readonly portrait: string | null;
  readonly emblem: string | null;
  /** For a cartridge that has to say everything itself: the numbers, and what the skill does. */
  readonly facts?: string;
  readonly about?: readonly string[];
}

/** What is printed on the back: who stands where, and who acts when. */
export interface Back {
  readonly rows: number;
  readonly cols: number;
  readonly members: readonly {
    readonly row: number;
    readonly col: number;
    /** 0 while they wait until turn 3. */
    readonly turn: number;
    readonly name: string;
    readonly cost: string;
    readonly portrait: string | null;
  }[];
  readonly foot: string;
}

/** One unit wide and 0.74 tall, lip included. */
export const CARTRIDGE = { w: 1, h: 0.74, d: 0.13 } as const;
const PAPER = '#e9e6df';
const INK = '#1b1c20';
const TITLE = '"Dela Gothic One", sans-serif';
const TEXT = '"Reddit Sans Variable", sans-serif';

const images = new Keep(
  48,
  (url) =>
    new Promise<HTMLImageElement | null>((done) => {
      const img = new Image();
      img.onload = () => {
        done(img);
      };
      img.onerror = () => {
        done(null);
      };
      img.src = url;
    }),
);
const image = (url: string | null): Promise<HTMLImageElement | null> =>
  url === null ? Promise.resolve(null) : images.get(url);

/** Breaks a title over lines and picks the biggest size that fits. */
function fitTitle(pen: CanvasRenderingContext2D, title: string, width: number, height: number, most = 108) {
  const words = title.split(' ');
  for (let size = most; size > 30; size -= 6) {
    pen.font = `${size}px ${TITLE}`;
    const lines: string[] = [];
    for (const word of words) {
      const last = lines.at(-1);
      const longer = last === undefined ? word : `${last} ${word}`;
      if (last === undefined || pen.measureText(longer).width > width) lines.push(word);
      else lines[lines.length - 1] = longer;
    }
    const fits = lines.every((l) => pen.measureText(l).width <= width);
    if (fits && lines.length * size * 1.08 <= height) return { size, lines };
  }
  return { size: 30, lines: [title] };
}

/** Sentences over at most so many rows, each as wide as it may be. What does not fit ends in dots. */
function wrapped(
  pen: CanvasRenderingContext2D,
  sentences: readonly string[],
  widthOf: (row: number) => number,
  most: number,
): string[] {
  const rows: string[] = [];
  for (const sentence of sentences) {
    let isFirst = true;
    for (const word of sentence.split(' ')) {
      const last = rows.at(-1);
      const longer = isFirst || last === undefined ? word : `${last} ${word}`;
      const isNew = isFirst || last === undefined || pen.measureText(longer).width > widthOf(rows.length - 1);
      if (isNew) rows.push(word);
      else rows[rows.length - 1] = longer;
      isFirst = false;
    }
  }
  if (rows.length <= most) return rows;
  return [...rows.slice(0, Math.max(0, most - 1)), `${rows[Math.max(0, most - 1)] ?? ''} ...`];
}

const LABEL = { w: 1024, h: 688 } as const;
function paint(pen: CanvasRenderingContext2D, label: Label, art: readonly (HTMLImageElement | null)[]): void {
  const [place, portrait, emblem] = art;
  const { w, h } = LABEL;
  const split = 560;
  pen.fillStyle = PAPER;
  pen.fillRect(0, 0, w, h);
  // The picture side.
  pen.fillStyle = label.shell;
  pen.fillRect(split, 0, w - split, h);
  if (place) {
    const s = place.naturalHeight;
    pen.drawImage(place, s * 0.16, 0, (s * (w - split)) / h, s, split, 0, w - split, h);
  }
  // Big enough to keep the face in the upper half and still reach the foot.
  if (portrait) pen.drawImage(portrait, split - 62, h - 650, 650, 650);
  // The paper runs under the title in a slope, so the two halves belong together.
  pen.fillStyle = PAPER;
  pen.beginPath();
  pen.moveTo(0, 0);
  pen.lineTo(split + 46, 0);
  pen.lineTo(split - 34, h);
  pen.lineTo(0, h);
  pen.fill();
  pen.fillStyle = label.shell;
  pen.beginPath();
  pen.moveTo(split + 46, 0);
  pen.lineTo(split + 70, 0);
  pen.lineTo(split - 10, h);
  pen.lineTo(split - 34, h);
  pen.fill();
  pen.fillRect(0, h - 96, split - 24, 96);
  pen.textBaseline = 'alphabetic';
  pen.fillStyle = INK;
  pen.font = `700 27px ${TEXT}`;
  pen.fillText(label.print, 46, 66);
  const { facts, about } = label;
  const { size, lines } = about
    ? fitTitle(pen, label.title, split - 80, 150, 72)
    : fitTitle(pen, label.title, split - 96, 400);
  pen.font = `${size}px ${TITLE}`;
  lines.forEach((l, i) => {
    pen.fillText(l, 44, 100 + size + i * size * 1.08);
  });
  if (facts !== undefined && about) {
    let y = 100 + size * (1 + (lines.length - 1) * 1.08) + 50;
    pen.fillStyle = label.shell;
    pen.font = `800 31px ${TEXT}`;
    pen.fillText(facts, 46, y, split - 90);
    pen.fillStyle = INK;
    pen.font = `500 26px ${TEXT}`;
    y += 44;
    // The paper gets narrower towards the foot.
    for (const line of wrapped(
      pen,
      about,
      (row) => split - 74 - ((y + row * 33) / h) * 80,
      Math.floor((h - 112 - y) / 33) + 1,
    )) {
      pen.fillText(line, 46, y);
      y += 33;
    }
  }
  pen.fillStyle = '#ffffff';
  pen.font = `600 33px ${TEXT}`;
  pen.fillText(label.line, emblem ? 122 : 46, h - 36, split - 190);
  if (emblem) pen.drawImage(emblem, 40, h - 84, 72, 72);
}

function paintBack(
  pen: CanvasRenderingContext2D,
  back: Back,
  shell: string,
  art: readonly (HTMLImageElement | null)[],
) {
  const { w, h } = LABEL;
  const { rows, cols, members, foot } = back;
  pen.textBaseline = 'alphabetic';
  pen.fillStyle = PAPER;
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = shell;
  pen.fillRect(44, 40, 584, 46);
  pen.fillRect(0, h - 84, w, 84);
  pen.fillStyle = '#ffffff';
  pen.font = `600 27px ${TEXT}`;
  pen.textAlign = 'center';
  pen.fillText('Enemy side', 336, 72);
  pen.textAlign = 'left';
  pen.font = `600 33px ${TEXT}`;
  pen.fillText(foot, 46, h - 31);

  const step = Math.min(592 / cols, 482 / rows);
  const left = 336 - (step * cols - 8) / 2;
  const box = (row: number, col: number) => [left + col * step, 104 + row * step, step - 8, step - 8] as const;
  pen.fillStyle = '#d3cec4';
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      pen.beginPath();
      pen.roundRect(...box(row, col), 12);
      pen.fill();
    }
  }
  members.forEach(({ row, col, turn, name, cost }, i) => {
    const [x, y, size] = box(row, col);
    const picture = art[i];
    pen.save();
    pen.beginPath();
    pen.roundRect(x, y, size, size, 12);
    pen.clip();
    if (picture) pen.drawImage(picture, x, y, size, size);
    pen.fillStyle = shell;
    pen.fillRect(x, y, 40, 40);
    pen.restore();
    const mark = turn > 0 ? String(turn) : '–';
    pen.fillStyle = '#ffffff';
    pen.font = `800 28px ${TEXT}`;
    pen.textAlign = 'center';
    pen.fillText(mark, x + 20, y + 30);
    // The same number again in the list, so a face and a name find each other.
    const line = 82 + i * 66;
    pen.fillStyle = shell;
    pen.fillText(mark, 684, line);
    pen.fillStyle = INK;
    pen.font = `700 32px ${TEXT}`;
    pen.textAlign = 'left';
    pen.fillText(name, 716, line, 180);
    pen.font = `500 28px ${TEXT}`;
    pen.textAlign = 'right';
    pen.fillText(turn > 0 ? cost : 'turn 3', 982, line);
    pen.textAlign = 'left';
  });
}

/** The front and the back as one flat picture. */
export async function bothSides(label: Label, back: Back): Promise<Blob> {
  const { w, h } = LABEL;
  const [edge, gap] = [48, 32];
  const sheet = document.createElement('canvas');
  sheet.width = 2 * w + gap + 2 * edge;
  sheet.height = h + 2 * edge;
  const pen = sheet.getContext('2d');
  if (!pen) throw new Error('This browser cannot draw.');
  const [front, faces] = await Promise.all([
    Promise.all([label.place, label.portrait, label.emblem].map(image)),
    Promise.all(back.members.map((m) => image(m.portrait))),
    document.fonts.load(`60px ${TITLE}`),
    document.fonts.load(`600 30px ${TEXT}`),
  ]);
  pen.fillStyle = label.shell;
  pen.fillRect(0, 0, sheet.width, sheet.height);
  const print = (x: number, draw: () => void) => {
    pen.save();
    pen.translate(x, edge);
    pen.beginPath();
    pen.roundRect(0, 0, w, h, 26);
    pen.clip();
    draw();
    pen.restore();
  };
  print(edge, () => {
    paint(pen, label, front);
  });
  print(edge + w + gap, () => {
    paintBack(pen, back, label.shell, faces);
  });
  return new Promise((done, fail) => {
    sheet.toBlob((blob) => {
      if (blob) done(blob);
      else fail(new Error('The picture could not be made.'));
    }, 'image/png');
  });
}

function outline(): Shape {
  const { w, h } = CARTRIDGE;
  const [x, top, bottom, lip, step, r] = [w / 2, h / 2, -h / 2, 0.075, 0.05, 0.035];
  const s = new Shape();
  s.moveTo(-x + r, top);
  s.lineTo(x - r, top);
  s.quadraticCurveTo(x, top, x, top - r);
  s.lineTo(x, bottom + lip);
  s.lineTo(x - step, bottom + lip);
  s.lineTo(x - step, bottom + r * 0.5);
  s.quadraticCurveTo(x - step, bottom, x - step - r * 0.5, bottom);
  s.lineTo(-x + step + r * 0.5, bottom);
  s.quadraticCurveTo(-x + step, bottom, -x + step, bottom + r * 0.5);
  s.lineTo(-x + step, bottom + lip);
  s.lineTo(-x, bottom + lip);
  s.lineTo(-x, top - r);
  s.quadraticCurveTo(-x, top, -x + r, top);
  return s;
}
let shared: ExtrudeGeometry | null = null;
const shell = (): ExtrudeGeometry => {
  if (shared) return shared;
  shared = new ExtrudeGeometry(outline(), {
    depth: CARTRIDGE.d - 0.024,
    bevelSize: 0.01,
    bevelThickness: 0.012,
    bevelSegments: 3,
    curveSegments: 6,
  });
  shared.translate(0, 0, -(CARTRIDGE.d - 0.024) / 2);
  return shared;
};
const ridge = new PlaneGeometry(0.028, 0.012);
const back = new PlaneGeometry(0.8, 0.5);

/** A sheet of label paper: printed at once, and again when its pictures are there. */
function printed(
  urls: readonly (string | null)[],
  print: (pen: CanvasRenderingContext2D, art: readonly (HTMLImageElement | null)[]) => void,
): Mesh {
  const sheet = document.createElement('canvas');
  sheet.width = LABEL.w;
  sheet.height = LABEL.h;
  const pen = sheet.getContext('2d');
  const map = new CanvasTexture(sheet);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 8;
  if (pen) {
    print(pen, []);
    void Promise.all(urls.map(image)).then((art) => {
      print(pen, art);
      map.needsUpdate = true;
    });
  }
  return new Mesh(
    new PlaneGeometry(0.872, 0.586),
    new MeshPhysicalMaterial({
      map,
      roughness: 0.9,
      specularIntensity: 0.25,
      clearcoat: 0.16,
      clearcoatRoughness: 0.2,
    }),
  );
}

/** A game cartridge: coloured plastic, grip ridges, and a printed label. */
export function makeCartridge(label: Label): Group {
  const cartridge = new Group();
  const plastic = new MeshPhysicalMaterial({
    color: label.shell,
    roughness: 0.42,
    clearcoat: 0.35,
    clearcoatRoughness: 0.35,
  });
  cartridge.add(new Mesh(shell(), plastic));
  const front = CARTRIDGE.d / 2 + 0.001;
  const dark = new MeshStandardMaterial({ color: new Color(label.shell).multiplyScalar(0.42), roughness: 0.7 });
  for (const side of [-1, 1]) {
    for (let i = 0; i < 9; i++) {
      const groove = new Mesh(ridge, dark);
      groove.position.set(side * 0.473, 0.25 - i * 0.055, front);
      cartridge.add(groove);
    }
  }
  const plate = new Mesh(back, dark);
  plate.rotation.y = Math.PI;
  plate.position.set(0, 0.052, -front);
  cartridge.add(plate);

  const paper = printed([label.place, label.portrait, label.emblem], (pen, art) => {
    paint(pen, label, art);
  });
  paper.position.set(0, 0.052, front);
  const rim = new Mesh(new PlaneGeometry(0.888, 0.602), dark);
  rim.position.set(0, 0.052, front - 0.0005);
  cartridge.add(rim, paper);
  return cartridge;
}

/** Prints the back. Only done for a cartridge somebody turns over. */
export function printBack(cartridge: Group, back: Back, shell: string): void {
  const art = back.members.map((m) => m.portrait);
  const paper = printed(art, (pen, pictures) => {
    paintBack(pen, back, shell, pictures);
  });
  paper.rotation.y = Math.PI;
  paper.position.set(0, 0.052, -CARTRIDGE.d / 2 - 0.003);
  cartridge.add(paper);
}

/** Frees one cartridge. The plastic's shape is shared by all of them, so it stays. */
export function dropCartridge(cartridge: Object3D): void {
  cartridge.removeFromParent();
  const common = new Set<unknown>([shared, ridge, back]);
  cartridge.traverse((part) => {
    if (!(part instanceof Mesh)) return;
    const mesh = part as Mesh;
    if (!common.has(mesh.geometry)) mesh.geometry.dispose();
    for (const material of [mesh.material].flat()) {
      if (material instanceof MeshPhysicalMaterial) material.map?.dispose();
      material.dispose();
    }
  });
}
