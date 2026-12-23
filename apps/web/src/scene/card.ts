import {
  AdditiveBlending,
  CanvasTexture,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  PlaneGeometry,
  SRGBColorSpace,
  TextureLoader,
  type ColorRepresentation,
} from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

export interface CardFace {
  readonly picture: string | null;
  readonly name: string;
  readonly initials: string;
  /** The plastic: the colour of its element. */
  readonly colour: string;
}
/** A card on the board. */
export interface BoardCard extends CardFace {
  readonly id: string;
  readonly row: number;
  readonly col: number;
}

export const CARD = { w: 1.9, h: 2.3, d: 0.16 } as const;
const loader = new TextureLoader();
const FONT = '"Reddit Sans Variable", sans-serif';

/** A picture drawn with text. */
export function drawn(w: number, h: number, draw: (pen: CanvasRenderingContext2D) => void): CanvasTexture {
  const sheet = document.createElement('canvas');
  sheet.width = w;
  sheet.height = h;
  const pen = sheet.getContext('2d');
  if (pen) draw(pen);
  const texture = new CanvasTexture(sheet);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

/** A soft round light, laid on a surface. */
export function glow(colour: ColorRepresentation, w: number, h: number): Mesh<PlaneGeometry, MeshBasicMaterial> {
  const map = drawn(128, 128, (pen) => {
    const fade = pen.createRadialGradient(64, 64, 0, 64, 64, 64);
    fade.addColorStop(0, 'rgba(255,255,255,1)');
    fade.addColorStop(0.35, 'rgba(255,255,255,.35)');
    fade.addColorStop(1, 'rgba(255,255,255,0)');
    pen.fillStyle = fade;
    pen.fillRect(0, 0, 128, 128);
  });
  const material = new MeshBasicMaterial({
    map,
    color: colour,
    transparent: true,
    blending: AdditiveBlending,
    depthWrite: false,
  });
  return new Mesh(new PlaneGeometry(w, h), material);
}

/** A fighter: the real portrait in coloured plastic, the name on a paper strip. */
export function makeCard({ picture, name, initials, colour }: CardFace): Group {
  const card = new Group();
  const body = new Mesh(
    new RoundedBoxGeometry(CARD.w, CARD.h, CARD.d, 3, 0.07),
    new MeshPhysicalMaterial({ color: colour, roughness: 0.4, clearcoat: 0.4, clearcoatRoughness: 0.3 }),
  );
  body.castShadow = true;
  card.add(body);

  const front = CARD.d / 2 + 0.004;
  const size = CARD.w - 0.16;
  // The portraits fade out towards white at their edges, so they sit on a pale plate.
  const plate = new Mesh(new PlaneGeometry(size, size), new MeshBasicMaterial({ color: '#dfe3ea' }));
  plate.position.set(0, (CARD.h - size) / 2 - 0.08, front - 0.002);
  card.add(plate);
  const faceMaterial = new MeshBasicMaterial({ color: '#ffffff', transparent: true });
  faceMaterial.map = drawn(256, 256, (pen) => {
    pen.fillStyle = '#59606e';
    pen.font = `700 96px ${FONT}`;
    pen.textAlign = 'center';
    pen.textBaseline = 'middle';
    pen.fillText(initials, 128, 134);
  });
  const face = new Mesh(new PlaneGeometry(size, size), faceMaterial);
  face.position.set(0, (CARD.h - size) / 2 - 0.08, front);
  if (picture !== null) {
    loader.load(picture, (map) => {
      map.colorSpace = SRGBColorSpace;
      map.anisotropy = 8;
      faceMaterial.map?.dispose();
      faceMaterial.map = map;
      faceMaterial.needsUpdate = true;
    });
  }
  card.add(face);

  const label = new Mesh(
    new PlaneGeometry(size, 0.36),
    new MeshBasicMaterial({
      map: drawn(512, 106, (pen) => {
        pen.fillStyle = '#e9e6df';
        pen.fillRect(0, 0, 512, 106);
        pen.fillStyle = '#1b1c20';
        pen.textAlign = 'center';
        pen.textBaseline = 'middle';
        let points = 66;
        do pen.font = `800 ${points}px ${FONT}`;
        while (pen.measureText(name).width > 470 && (points -= 3) > 24);
        pen.fillText(name, 256, 56);
      }),
    }),
  );
  label.position.set(0, -CARD.h / 2 + 0.25, front);
  card.add(label);
  return card;
}
