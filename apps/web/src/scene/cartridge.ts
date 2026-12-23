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
}

/** One unit wide and 0.74 tall, lip included. */
export const CARTRIDGE = { w: 1, h: 0.74, d: 0.13 } as const;
const PAPER = '#e9e6df';
const INK = '#1b1c20';
const TITLE = '"Dela Gothic One", sans-serif';
const TEXT = '"Reddit Sans Variable", sans-serif';

const images = new Map<string, Promise<HTMLImageElement | null>>();
function image(url: string | null): Promise<HTMLImageElement | null> {
  if (url === null) return Promise.resolve(null);
  const found =
    images.get(url) ??
    new Promise<HTMLImageElement | null>((done) => {
      const img = new Image();
      img.onload = () => {
        done(img);
      };
      img.onerror = () => {
        done(null);
      };
      img.src = url;
    });
  images.set(url, found);
  return found;
}

/** Breaks a title over lines and picks the biggest size that fits. */
function fitTitle(pen: CanvasRenderingContext2D, title: string, width: number, height: number) {
  const words = title.split(' ');
  for (let size = 108; size > 30; size -= 6) {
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
  if (portrait) pen.drawImage(portrait, split - 40, h - 560, 560, 560);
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
  const { size, lines } = fitTitle(pen, label.title, split - 96, 400);
  pen.font = `${size}px ${TITLE}`;
  lines.forEach((l, i) => {
    pen.fillText(l, 44, 100 + size + i * size * 1.08);
  });
  pen.fillStyle = '#ffffff';
  pen.font = `600 33px ${TEXT}`;
  pen.fillText(label.line, emblem ? 122 : 46, h - 36, split - 190);
  if (emblem) pen.drawImage(emblem, 40, h - 84, 72, 72);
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
  plate.position.z = -front;
  cartridge.add(plate);

  const sheet = document.createElement('canvas');
  sheet.width = LABEL.w;
  sheet.height = LABEL.h;
  const pen = sheet.getContext('2d');
  const map = new CanvasTexture(sheet);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 8;
  if (pen) {
    paint(pen, label, []);
    void Promise.all([label.place, label.portrait, label.emblem].map(image)).then((art) => {
      paint(pen, label, art);
      map.needsUpdate = true;
    });
  }
  const paper = new Mesh(
    new PlaneGeometry(0.872, 0.586),
    new MeshPhysicalMaterial({
      map,
      roughness: 0.9,
      specularIntensity: 0.25,
      clearcoat: 0.16,
      clearcoatRoughness: 0.2,
    }),
  );
  paper.position.set(0, 0.052, front);
  const rim = new Mesh(new PlaneGeometry(0.888, 0.602), dark);
  rim.position.set(0, 0.052, front - 0.0005);
  cartridge.add(rim, paper);
  return cartridge;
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
