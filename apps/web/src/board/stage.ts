import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { Tile } from '../team-rules.ts';
import { elementOfUnit, type AppUnit } from '../units.ts';
import type { BoardColors } from './colors.ts';
import { BASE, baseGeometry, nameGeometry, VOXEL } from './voxel.ts';

export const ROWS = 3;
export const COLS = 4;
export const ROW_NAMES = ['Front', 'Middle', 'Back'] as const;
const TILE = { x: 1.1, z: 1.5 } as const;
const MAT = { w: COLS * TILE.x + 0.7, d: ROWS * TILE.z + 0.76 } as const;
const CARD = 0.66;
/** How far a piece leans when it lies down, in radians. */
const LYING = 1.36;
const EDGE_TONE = '#8d8d8d';
const DIM_TONE = '#66756e';

export type View = 'desk' | 'top';
export interface Point {
  readonly x: number;
  readonly y: number;
}

export const tileCentre = ({ row, col }: Tile): THREE.Vector3 =>
  new THREE.Vector3((col - (COLS - 1) / 2) * TILE.x, 0, (row - (ROWS - 1) / 2) * TILE.z);

interface Piece {
  readonly root: THREE.Group;
  /** The standing part. */
  readonly body: THREE.Group;
  readonly card: THREE.Group;
  readonly texture: THREE.CanvasTexture;
  readonly face: THREE.MeshBasicMaterial;
  readonly edge: THREE.MeshBasicMaterial;
  readonly label: THREE.Group;
  readonly floor: THREE.Group;
  readonly shadow: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  readonly contact: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  readonly at: THREE.Vector3;
  readonly to: THREE.Vector3;
  lift: number;
  toLift: number;
  tilt: number;
  toTilt: number;
  lay: number;
  toLay: number;
  sway: number;
  /** Not placed yet, so it drops in instead of sliding. */
  fresh: boolean;
  /** Follows the pointer without delay. */
  free: boolean;
}

interface Rest {
  readonly lift?: number;
  readonly lying?: boolean;
  readonly dim?: boolean;
  readonly now?: boolean;
}

function canvas2d(w: number, h: number): CanvasRenderingContext2D {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('This browser cannot draw on a canvas.');
  return context;
}

/** The cutting mat: tiles, a ruler along two sides, and the row names. */
function matTexture(colors: BoardColors): THREE.CanvasTexture {
  const scale = 300;
  const c = canvas2d(MAT.w * scale, MAT.d * scale);
  const halfW = (COLS * TILE.x) / 2;
  const halfD = (ROWS * TILE.z) / 2;
  const x = (v: number) => (v + MAT.w / 2) * scale;
  const y = (v: number) => (v + MAT.d / 2) * scale;
  const line = (x0: number, y0: number, x1: number, y1: number) => {
    c.beginPath();
    c.moveTo(x0, y0);
    c.lineTo(x1, y1);
    c.stroke();
  };
  c.fillStyle = colors.mat;
  c.fillRect(0, 0, c.canvas.width, c.canvas.height);
  c.fillStyle = colors.matAlt;
  for (let row = 0; row < ROWS; row++)
    for (let col = 0; col < COLS; col++) {
      if ((row + col) % 2 === 1) {
        c.fillRect(x(-halfW + col * TILE.x), y(-halfD + row * TILE.z), TILE.x * scale, TILE.z * scale);
      }
    }
  c.strokeStyle = colors.line;
  c.lineWidth = 3;
  for (let col = 0; col <= COLS; col++) line(x(-halfW + col * TILE.x), y(-halfD), x(-halfW + col * TILE.x), y(halfD));
  for (let row = 0; row <= ROWS; row++) line(x(-halfW), y(-halfD + row * TILE.z), x(halfW), y(-halfD + row * TILE.z));
  // Ruler ticks, ten to a tile, like a real cutting mat.
  c.lineWidth = 2;
  const tick = (i: number) => (i % 10 === 0 ? 0 : i % 5 === 0 ? 20 : 12);
  for (let i = 0; i <= COLS * 10; i++) {
    const at = x(-halfW + (i * TILE.x) / 10);
    line(at, y(halfD), at, y(halfD) + tick(i));
  }
  for (let i = 0; i <= ROWS * 10; i++) {
    const at = y(-halfD + (i * TILE.z) / 10);
    line(x(halfW), at, x(halfW) + tick(i), at);
  }
  c.fillStyle = colors.print;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = '700 46px "Zen Maru Gothic", sans-serif';
  ROW_NAMES.forEach((name, row) => {
    c.save();
    c.translate(x(-halfW) - 50, y(-halfD + (row + 0.5) * TILE.z));
    c.rotate(-Math.PI / 2);
    c.fillText(name, 0, 0);
    c.restore();
  });
  const texture = new THREE.CanvasTexture(c.canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

function roundedRectangle(w: number, d: number, r: number): THREE.Shape {
  const [a, b] = [w / 2, d / 2];
  const shape = new THREE.Shape();
  shape.moveTo(-a + r, -b);
  shape.lineTo(a - r, -b);
  shape.absarc(a - r, -b + r, r, -Math.PI / 2, 0, false);
  shape.lineTo(a, b - r);
  shape.absarc(a - r, b - r, r, 0, Math.PI / 2, false);
  shape.lineTo(-a + r, b);
  shape.absarc(-a + r, b - r, r, Math.PI / 2, Math.PI, false);
  shape.lineTo(-a, -b + r);
  shape.absarc(-a + r, -b + r, r, Math.PI, 1.5 * Math.PI, false);
  return shape;
}

function softSquare(): THREE.CanvasTexture {
  const c = canvas2d(96, 96);
  c.filter = 'blur(4px)';
  c.fillStyle = '#04140e';
  c.fillRect(10, 10, 76, 76);
  return new THREE.CanvasTexture(c.canvas);
}

/** The card's shadow, thrown back and to the right across the mat. */
function shadowGeometry(): THREE.BufferGeometry {
  const half = CARD / 2;
  const cast = (x: number, height: number) => [x + height * 0.36, 0, -height * 0.5 - 0.09];
  const corners = [cast(-half, 0), cast(half, 0), cast(half, CARD), cast(-half, CARD)].flat();
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(corners, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  return geometry;
}

/** Draws the mat and the pieces. It knows nothing about teams; the board tells it what goes where. */
export class Stage {
  /** Called after every drawn frame, so the page can keep its buttons over the tiles. */
  onFrame: () => void = () => undefined;
  view: View = 'desk';
  yaw = 0;
  pitch = 0.88;
  /** The player turned the mat, so a new window size no longer picks the angle. */
  turned = false;
  reduced = false;

  readonly pieces = new Map<string, Piece>();
  private readonly host: HTMLElement;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(24, 1, 0.1, 80);
  private readonly key = new THREE.DirectionalLight('#ffffff', 1.6);
  private readonly spot: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private readonly cord: THREE.InstancedMesh<THREE.BoxGeometry, THREE.MeshStandardMaterial>;
  private readonly shadowMap = softSquare();
  private readonly shadowShape = shadowGeometry();
  private readonly caster = new THREE.Raycaster();
  private mat: THREE.Mesh<THREE.ExtrudeGeometry, THREE.MeshBasicMaterial[]> | null = null;
  private order: readonly string[] = [];
  private angle: { pitch: number; yaw: number } | null = null;
  private frame = 0;
  private snap = false;

  /** Throws when the browser has no WebGL. */
  constructor(host: HTMLElement) {
    this.host = host;
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.domElement.setAttribute('aria-hidden', 'true');
    host.append(this.renderer.domElement);
    const room = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = room.fromScene(new RoomEnvironment(), 0.03).texture;
    room.dispose();
    this.key.position.set(-3, 6, 4);
    this.spot = new THREE.Mesh(
      new THREE.PlaneGeometry(TILE.x - 0.05, TILE.z - 0.05),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.55, depthWrite: false }),
    );
    this.spot.rotation.x = -Math.PI / 2;
    this.spot.position.y = 0.004;
    this.spot.visible = false;
    this.cord = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.042, 0.03, 0.042),
      new THREE.MeshStandardMaterial({ roughness: 0.55, envMapIntensity: 0.8 }),
      400,
    );
    this.cord.frustumCulled = false;
    this.scene.add(this.key, this.spot, this.cord);
    new ResizeObserver(() => {
      this.resize();
    }).observe(host);
  }

  setColors(colors: BoardColors): void {
    if (this.mat) {
      this.scene.remove(this.mat);
      this.mat.geometry.dispose();
      for (const material of this.mat.material) {
        material.map?.dispose();
        material.dispose();
      }
    }
    const geometry = new THREE.ExtrudeGeometry(roundedRectangle(MAT.w, MAT.d, 0.16), {
      depth: 0.1,
      bevelEnabled: false,
      curveSegments: 10,
    });
    const at = geometry.getAttribute('position');
    const uv = geometry.getAttribute('uv');
    for (let i = 0; i < uv.count; i++) uv.setXY(i, at.getX(i) / MAT.w + 0.5, at.getY(i) / MAT.d + 0.5);
    this.mat = new THREE.Mesh(geometry, [
      new THREE.MeshBasicMaterial({ map: matTexture(colors), toneMapped: false }),
      new THREE.MeshBasicMaterial({ color: colors.matEdge, toneMapped: false }),
    ]);
    this.mat.rotation.x = -Math.PI / 2;
    this.mat.position.y = -0.1;
    this.scene.add(this.mat);
    this.scene.environmentIntensity = colors.surroundings;
    this.key.intensity = colors.lamp;
    this.key.color.set(colors.lampTone);
    this.cord.material.color.set(colors.cord);
    this.draw();
  }

  /** Builds a piece: a voxel base, the name in voxel letters in front, and the card standing behind it. */
  add(unit: AppUnit, picture: HTMLCanvasElement): void {
    const voxels = (extra: THREE.MeshStandardMaterialParameters = {}) =>
      new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, envMapIntensity: 0.75, ...extra });

    const texture = new THREE.CanvasTexture(picture);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 8;
    const print = { map: texture, alphaTest: 0.45, side: THREE.DoubleSide, toneMapped: false } as const;
    const face = new THREE.MeshBasicMaterial(print);
    const edge = new THREE.MeshBasicMaterial({ ...print, color: EDGE_TONE });
    // Darker copies just behind the picture give the card a thick edge in its own colours.
    const card = new THREE.Group();
    const sheet = new THREE.PlaneGeometry(CARD, CARD);
    for (let i = 0; i < 5; i++) {
      const layer = new THREE.Mesh(sheet, i < 4 ? edge : face);
      layer.position.set(0, CARD / 2, (i - 4) * 0.008);
      card.add(layer);
    }
    const body = new THREE.Group();
    body.position.set(0, VOXEL * 3, -0.09);
    body.add(card);

    const letters = nameGeometry(unit.character, unit.emblem, unit.tint);
    letters.computeBoundingBox();
    const wide = (letters.boundingBox?.max.x ?? 0) * 2;
    const name = new THREE.Mesh(letters, voxels({ emissive: '#ffffff', emissiveIntensity: 0.22 }));
    if (wide > 0.98) name.scale.setScalar(0.98 / wide);
    const label = new THREE.Group();
    label.position.set(0, VOXEL * 3 + 0.015, 0.27);
    label.add(name);

    const root = new THREE.Group();
    const gem = elementOfUnit(unit)?.color ?? null;
    root.add(new THREE.Mesh(baseGeometry(unit.tint, unit.sp, gem), voxels()), body, label);
    root.traverse((part) => {
      part.userData.unitId = unit.id;
    });

    const flat = { transparent: true, depthWrite: false, toneMapped: false } as const;
    const shadow = new THREE.Mesh(
      this.shadowShape,
      new THREE.MeshBasicMaterial({ ...flat, map: this.shadowMap, side: THREE.DoubleSide }),
    );
    shadow.position.y = 0.006;
    const contact = new THREE.Mesh(
      new THREE.PlaneGeometry(BASE.w * VOXEL + 0.05, BASE.d * VOXEL + 0.05),
      new THREE.MeshBasicMaterial({ ...flat, color: '#04140e' }),
    );
    contact.rotation.x = -Math.PI / 2;
    contact.position.set(0.03, 0.005, -0.03);
    const floor = new THREE.Group();
    floor.add(shadow, contact);

    this.scene.add(root, floor);
    this.pieces.set(unit.id, {
      root,
      body,
      card,
      texture,
      face,
      edge,
      label,
      floor,
      shadow,
      contact,
      at: new THREE.Vector3(),
      to: new THREE.Vector3(),
      lift: 0,
      toLift: 0,
      tilt: 0,
      toTilt: 0,
      lay: -0.75,
      toLay: -0.75,
      sway: 0,
      fresh: true,
      free: false,
    });
    this.draw();
  }

  /** The card's picture changed. */
  repaint(unitId: string): void {
    const piece = this.pieces.get(unitId);
    if (!piece) return;
    piece.texture.needsUpdate = true;
    this.draw();
  }

  remove(unitId: string): void {
    const piece = this.pieces.get(unitId);
    if (!piece) return;
    this.scene.remove(piece.root, piece.floor);
    piece.texture.dispose();
    for (const group of [piece.root, piece.floor])
      group.traverse((part) => {
        if (!(part instanceof THREE.Mesh)) return;
        const mesh = part as THREE.Mesh<THREE.BufferGeometry, THREE.Material>;
        if (mesh.geometry !== this.shadowShape) mesh.geometry.dispose();
        mesh.material.dispose();
      });
    this.pieces.delete(unitId);
    this.draw();
  }

  /** Sends a piece to its tile. */
  settle(unitId: string, tile: Tile, { lift = 0, lying = false, dim = false, now = false }: Rest): void {
    const piece = this.pieces.get(unitId);
    if (!piece) return;
    piece.face.color.set(dim ? DIM_TONE : '#ffffff');
    piece.edge.color.set(dim ? DIM_TONE : EDGE_TONE);
    piece.to.copy(tileCentre(tile));
    piece.to.z += lying ? 0.09 : 0.06;
    piece.toLay = this.view === 'top' ? -1.45 : -0.75;
    piece.toLift = lift;
    piece.toTilt = lying ? -LYING : 0;
    piece.free = false;
    if (piece.fresh) {
      piece.fresh = false;
      piece.at.copy(piece.to);
      piece.lift = this.reduced ? 0 : 0.7;
    }
    if (now) {
      piece.at.copy(piece.to);
      piece.lift = lift;
      piece.tilt = piece.toTilt;
      piece.lay = piece.toLay;
    }
    this.draw();
  }

  /** Picks a piece up. `from` is where a piece from the list appears. */
  grab(unitId: string, from: THREE.Vector3 | null): THREE.Vector3 {
    const piece = this.pieces.get(unitId);
    if (!piece) return new THREE.Vector3();
    if (from) {
      piece.fresh = false;
      piece.at.copy(from);
      piece.to.copy(from);
      piece.lift = 0.3;
    }
    piece.free = true;
    piece.toLift = 0.34;
    piece.toTilt = this.view === 'top' ? -LYING : 0;
    this.draw();
    return piece.at.clone();
  }

  carryTo(unitId: string, point: THREE.Vector3): void {
    this.pieces.get(unitId)?.to.copy(point);
    this.draw();
  }

  /** Lights up a tile: yellow when the piece may land there, red when not. */
  mark(tile: Tile | null, allowed = true): void {
    this.spot.visible = tile !== null;
    if (tile) {
      const { x, z } = tileCentre(tile);
      this.spot.position.x = x;
      this.spot.position.z = z;
      this.spot.material.color.set(allowed ? '#ffcc17' : '#ff5a4d');
    }
    this.draw();
  }

  setOrder(unitIds: readonly string[]): void {
    this.order = unitIds;
    this.draw();
  }

  setView(view: View): void {
    if (view === this.view) return;
    this.view = view;
    this.yaw = 0;
    this.draw();
  }

  draw(snap = false): void {
    this.snap ||= snap;
    if (this.frame === 0) this.frame = requestAnimationFrame(this.tick);
  }

  toScreen(point: THREE.Vector3): Point {
    const p = point.clone().project(this.camera);
    return { x: ((p.x + 1) / 2) * this.host.clientWidth, y: ((1 - p.y) / 2) * this.host.clientHeight };
  }

  /** The box around a tile on screen. */
  tileBox(tile: Tile): { left: number; top: number; width: number; height: number } {
    const { x, z } = tileCentre(tile);
    const corners = [-1, 1].flatMap((i) =>
      [-1, 1].map((j) => this.toScreen(new THREE.Vector3(x + (i * TILE.x) / 2, 0, z + (j * TILE.z) / 2))),
    );
    const left = Math.min(...corners.map((c) => c.x));
    const top = Math.min(...corners.map((c) => c.y));
    return {
      left,
      top,
      width: Math.max(...corners.map((c) => c.x)) - left,
      height: Math.max(...corners.map((c) => c.y)) - top,
    };
  }

  /** Where the words "Enemy side" go: above the front row, clear of its pieces. */
  enemySide(): Point {
    return this.toScreen(new THREE.Vector3(0, this.view === 'top' ? 0 : 0.72, (-ROWS * TILE.z) / 2 - 0.1));
  }

  pieceAt(clientX: number, clientY: number): string | null {
    this.aimRay(clientX, clientY);
    const [hit] = this.caster.intersectObjects([...this.pieces.values()].map((p) => p.root));
    const id: unknown = hit?.object.userData.unitId;
    return typeof id === 'string' ? id : null;
  }

  groundAt(clientX: number, clientY: number): THREE.Vector3 | null {
    this.aimRay(clientX, clientY);
    return this.caster.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), new THREE.Vector3());
  }

  tileAt(point: THREE.Vector3 | null): Tile | null {
    if (!point) return null;
    const col = Math.floor(point.x / TILE.x + COLS / 2);
    const row = Math.floor(point.z / TILE.z + ROWS / 2);
    return row >= 0 && col >= 0 && row < ROWS && col < COLS ? { row, col } : null;
  }

  private aimRay(clientX: number, clientY: number): void {
    const box = this.host.getBoundingClientRect();
    const x = ((clientX - box.left) / box.width) * 2 - 1;
    const y = 1 - ((clientY - box.top) / box.height) * 2;
    this.caster.setFromCamera(new THREE.Vector2(x, y), this.camera);
  }

  private resize(): void {
    const { clientWidth: w, clientHeight: h } = this.host;
    if (w === 0 || h === 0) return;
    this.renderer.setSize(w, h);
    this.camera.aspect = w / h;
    // A phone looks down more steeply, so the rows do not cover each other.
    if (!this.turned) this.pitch = w < 640 ? 1.06 : 0.88;
    this.camera.updateProjectionMatrix();
    this.draw(true);
  }

  /** Moves the camera towards the wanted angle and fits the whole mat in view. Returns true while still turning. */
  private aimCamera(snap: boolean): boolean {
    const want = this.view === 'top' ? { pitch: 1.5, yaw: 0 } : { pitch: this.pitch, yaw: this.yaw };
    const now = (this.angle ??= { ...want });
    const ease = snap || this.reduced ? 1 : 0.16;
    now.pitch += (want.pitch - now.pitch) * ease;
    now.yaw += (want.yaw - now.yaw) * ease;
    const flat = Math.cos(now.pitch);
    const direction = new THREE.Vector3(Math.sin(now.yaw) * flat, Math.sin(now.pitch), Math.cos(now.yaw) * flat);
    const mustShow = [
      ...[-1, 1].flatMap((i) => [-1, 1].map((j) => new THREE.Vector3((i * MAT.w) / 2, -0.1, (j * MAT.d) / 2))),
      new THREE.Vector3(-1.9, 1.1, -1.42),
      new THREE.Vector3(1.9, 1.1, -1.42),
    ];
    const middle = new THREE.Vector3();
    const axis = new THREE.Vector3();
    let distance = 6;
    for (let i = 0; i < 24; i++) {
      this.camera.position.copy(middle).addScaledVector(direction, distance);
      this.camera.lookAt(middle);
      this.camera.updateMatrixWorld();
      const seen = mustShow.map((p) => p.clone().project(this.camera));
      const [x0, x1] = [Math.min(...seen.map((p) => p.x)), Math.max(...seen.map((p) => p.x))];
      const [y0, y1] = [Math.min(...seen.map((p) => p.y)), Math.max(...seen.map((p) => p.y))];
      const half = Math.tan((this.camera.fov * Math.PI) / 360) * distance;
      middle.addScaledVector(
        axis.setFromMatrixColumn(this.camera.matrixWorld, 0),
        ((x0 + x1) / 2) * half * this.camera.aspect,
      );
      middle.addScaledVector(axis.setFromMatrixColumn(this.camera.matrixWorld, 1), ((y0 + y1) / 2) * half);
      distance *= Math.max(x1 - x0, y1 - y0) / 2 / 0.965;
    }
    return Math.abs(want.pitch - now.pitch) + Math.abs(want.yaw - now.yaw) > 0.001;
  }

  private readonly tick = (): void => {
    this.frame = 0;
    if (!this.mat) return;
    let moving = this.aimCamera(this.snap);
    this.snap = false;
    for (const piece of this.pieces.values()) moving = this.movePiece(piece) || moving;
    this.drawCord();
    this.renderer.render(this.scene, this.camera);
    this.onFrame();
    if (moving) this.draw();
  };

  /** One step towards where a piece belongs. Returns true while it still moves. */
  private movePiece(p: Piece): boolean {
    const ease = this.reduced ? 1 : 0.2;
    const lean = this.reduced ? 0 : Math.max(-0.22, Math.min(0.22, (p.at.x - p.to.x) * 0.5));
    p.at.lerp(p.to, p.free ? 1 : ease);
    p.lift += (p.toLift - p.lift) * ease;
    p.tilt += (p.toTilt - p.tilt) * ease;
    p.lay += (p.toLay - p.lay) * ease;
    p.sway += (lean - p.sway) * 0.2;

    const lying = Math.min(1, -p.tilt / LYING);
    const upright = 1 - lying;
    p.root.position.set(p.at.x, p.lift, p.at.z);
    p.root.rotation.z = p.sway;
    p.body.rotation.x = p.tilt;
    p.body.position.y = VOXEL * 3 + 0.1 * Math.min(1, -p.tilt);
    p.body.scale.setScalar(1 - 0.2 * lying);
    p.label.rotation.x = p.lay;
    // The camera looks down, which squashes anything upright. The card leans back to face it and keeps its shape.
    p.card.rotation.x = -(Math.min(this.angle?.pitch ?? 0.88, 1.1) - 0.36) * upright;
    p.card.scale.y = 1 + 0.068 * upright;
    p.floor.position.set(p.at.x + p.lift * 0.36, 0, p.at.z - p.lift * 0.5);
    p.shadow.material.opacity = 0.42 * upright * (1 - Math.min(0.5, p.lift * 0.5));
    p.contact.material.opacity = 0.34 * (1 - Math.min(0.7, p.lift));

    return (
      p.at.distanceTo(p.to) > 0.002 ||
      Math.abs(p.toLift - p.lift) > 0.002 ||
      Math.abs(p.toTilt - p.tilt) > 0.004 ||
      Math.abs(p.toLay - p.lay) > 0.004 ||
      Math.abs(p.sway) > 0.003
    );
  }

  /** The action order as a dotted line of small cubes, from each piece to the next. */
  private drawCord(): void {
    const stops = this.order.flatMap((id) => this.pieces.get(id)?.at ?? []);
    const matrix = new THREE.Matrix4();
    const dot = new THREE.Vector3();
    let count = 0;
    for (const [i, from] of stops.entries()) {
      const next = stops[i + 1];
      if (!next) break;
      const steps = Math.max(2, Math.round(from.distanceTo(next) / 0.085));
      for (let k = 1; k < steps && count < this.cord.instanceMatrix.count; k++) {
        dot.lerpVectors(from, next, k / steps);
        this.cord.setMatrixAt(count++, matrix.makeTranslation(dot.x, 0.016, dot.z));
      }
    }
    this.cord.count = count;
    this.cord.instanceMatrix.needsUpdate = true;
  }
}
