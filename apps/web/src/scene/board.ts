import {
  BoxGeometry,
  Color,
  CylinderGeometry,
  DirectionalLight,
  Group,
  HemisphereLight,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  PlaneGeometry,
  PointLight,
  Quaternion,
  RingGeometry,
  Vector3,
  type Material,
} from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { CARD, drawn, glow, makeCard, type CardFace } from './card.ts';
import { discard, ease, Stage } from './stage.ts';

export interface BoardCard extends CardFace {
  readonly id: string;
  readonly row: number;
  readonly col: number;
  /** 1 for who acts first. 0 waits. */
  readonly turn: number;
}
export interface BoardLook {
  readonly accent: string;
  readonly dark: boolean;
}

const FONT = '"Chakra Petch", sans-serif';
const W = 40;
const D = 28;
const STEP = { x: 2.75, z: 2.9 };
/** The middle of the sockets. */
const HOME = { x: 0, z: 1.4 };

/** Always the same "random" numbers, so the board looks the same every day. */
function dice(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

const LOOKS = {
  dark: {
    sheet: '#0d1013',
    trace: '#1c242b',
    gold: '#6b5a34',
    print: '#59636f',
    part: '#15181d',
    metal: '#33383f',
    chip: '#0b0c0f',
    sky: 0.35,
    sun: 2.1,
    exposure: 1,
  },
  light: {
    sheet: '#d5dade',
    trace: '#bcc4cb',
    gold: '#b89a58',
    print: '#7c8792',
    part: '#eceff2',
    metal: '#c3c9d0',
    chip: '#2a2e35',
    sky: 0.9,
    sun: 1.9,
    exposure: 0.92,
  },
} as const;
type Look = (typeof LOOKS)[keyof typeof LOOKS];

/** The printed sheet itself: copper lines that turn at 45 degrees, pads, and white print. */
function sheet(look: Look) {
  return drawn(2048, 1434, (pen) => {
    const next = dice(7);
    const u = 2048 / W;
    pen.fillStyle = look.sheet;
    pen.fillRect(0, 0, 2048, 1434);
    pen.lineCap = 'round';
    pen.lineJoin = 'round';
    for (let bus = 0; bus < 46; bus++) {
      const lanes = 3 + Math.floor(next() * 7);
      const across = next() > 0.45;
      const x = next() * 2048;
      const y = next() * 1434;
      const run1 = 120 + next() * 420;
      const bend = (next() > 0.5 ? 1 : -1) * (40 + next() * 160);
      const run2 = 120 + next() * 480;
      pen.lineWidth = 2.4;
      pen.strokeStyle = look.trace;
      for (let lane = 0; lane < lanes; lane++) {
        const o = lane * 8;
        pen.beginPath();
        if (across) {
          pen.moveTo(x, y + o);
          pen.lineTo(x + run1 - (bend > 0 ? o : -o) * 0.41, y + o);
          pen.lineTo(x + run1 + Math.abs(bend) - (bend > 0 ? o : -o) * 0.41, y + o + bend);
          pen.lineTo(x + run1 + Math.abs(bend) + run2, y + o + bend);
        } else {
          pen.moveTo(x + o, y);
          pen.lineTo(x + o, y + run1 - (bend > 0 ? o : -o) * 0.41);
          pen.lineTo(x + o + bend, y + run1 + Math.abs(bend) - (bend > 0 ? o : -o) * 0.41);
          pen.lineTo(x + o + bend, y + run1 + Math.abs(bend) + run2);
        }
        pen.stroke();
      }
    }
    for (let i = 0; i < 900; i++) {
      const x = next() * 2048;
      const y = next() * 1434;
      pen.fillStyle = look.gold;
      pen.beginPath();
      pen.arc(x, y, 3.4, 0, 7);
      pen.fill();
      pen.fillStyle = look.sheet;
      pen.beginPath();
      pen.arc(x, y, 1.5, 0, 7);
      pen.fill();
    }
    pen.fillStyle = look.print;
    pen.strokeStyle = look.print;
    pen.font = `600 20px ${FONT}`;
    for (let i = 0; i < 90; i++) {
      const name = `${'RCLUQD'.charAt(Math.floor(next() * 6))}${100 + Math.floor(next() * 800)}`;
      pen.globalAlpha = 0.55;
      pen.fillText(name, next() * 2048, next() * 1434);
    }
    pen.globalAlpha = 1;
    pen.lineWidth = 3;
    const left = (HOME.x + W / 2 - 2.1 * STEP.x) * u;
    const top = (HOME.z + D / 2 - 1.62 * STEP.z) * u;
    pen.strokeRect(left, top, 4.2 * STEP.x * u, 3.1 * STEP.z * u);
    pen.font = `700 30px ${FONT}`;
    pen.fillText('FRONT', left + 10, top - 12);
    pen.fillText('BACK', left + 10, top + 3.1 * STEP.z * u + 34);
  });
}

const metal = (color: string, roughness = 0.4) => new MeshStandardMaterial({ color, metalness: 0.9, roughness });
const plastic = (color: string) => new MeshStandardMaterial({ color, metalness: 0.15, roughness: 0.55 });

function many(
  shape: BoxGeometry | CylinderGeometry | RoundedBoxGeometry,
  material: Material,
  spots: readonly Matrix4[],
) {
  const mesh = new InstancedMesh(shape, material, spots.length);
  spots.forEach((m, i) => {
    mesh.setMatrixAt(i, m);
  });
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}
const spot = (x: number, y: number, z: number, sx = 1, sy = 1, sz = 1) =>
  new Matrix4().compose(new Vector3(x, y, z), new Quaternion(), new Vector3(sx, sy, sz));

/** A light that comes on when the power reaches it. */
interface Lamp {
  readonly material: MeshBasicMaterial;
  /** 0 to 1: when in the start-up it lights. */
  readonly at: number;
  readonly strength: number;
  readonly pulse: number;
}

/** The desktop: the inside of a running PC, with the open team plugged into the middle of its board. */
export class Board {
  private readonly stage: Stage;
  private readonly parts = new Group();
  private readonly team = new Group();
  private readonly wires = new Group();
  private cards = new Map<string, { card: Group; key: string; lift: number; row: number; col: number }>();
  private lamps: Lamp[] = [];
  private readonly fans: Object3D[] = [];
  private readonly sun = new DirectionalLight('#ffffff', 2);
  private readonly sky = new HemisphereLight('#dfe8ff', '#20242c', 0.4);
  private readonly shine: PointLight[] = [];
  private accent = new Color('#ffffff');
  private look: BoardLook | null = null;
  private power = 0;
  private goal = 0;
  private hover: string | null = null;
  private readonly aim = { x: 0, y: 0, nowX: 0, nowY: 0 };
  private path: Vector3[] = [];
  private readonly sparks: Mesh<PlaneGeometry, MeshBasicMaterial>[] = [];
  private calm = false;

  constructor(canvas: HTMLCanvasElement) {
    this.stage = new Stage({
      canvas,
      shadows: true,
      update: (step, time) => {
        this.update(step, time);
      },
    });
    const { scene, renderer } = this.stage;
    renderer.shadowMap.autoUpdate = false;
    this.sun.position.set(-9, 16, 9);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    const eye = this.sun.shadow.camera;
    [eye.left, eye.right, eye.top, eye.bottom, eye.near, eye.far] = [-18, 18, 14, -14, 2, 44];
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.03;
    scene.add(this.sun, this.sky, this.parts, this.team, this.wires);
    for (const [x, z] of [
      [0, 3.4],
      [-9.5, -6.5],
      [10.5, 1],
    ] as const) {
      const light = new PointLight('#ffffff', 0, 14, 1.8);
      light.position.set(x, 2.6, z);
      this.shine.push(light);
      scene.add(light);
    }
    for (let i = 0; i < 5; i++) {
      const spark = glow('#ffffff', 1.1, 1.1);
      spark.rotation.x = -Math.PI / 2;
      spark.visible = false;
      this.sparks.push(spark);
      scene.add(spark);
    }
  }

  private lamp(
    mesh: Mesh<PlaneGeometry | BoxGeometry | RingGeometry, MeshBasicMaterial>,
    at: number,
    strength = 1,
    pulse = 0,
  ): void {
    this.lamps.push({ material: mesh.material, at, strength, pulse });
  }

  /** Everything on the board but the team. */
  private build(look: Look): void {
    for (const part of [...this.parts.children]) discard(part);
    this.lamps = [];
    this.fans.length = 0;
    const add = <T extends Object3D>(thing: T, x = 0, y = 0, z = 0): T => {
      thing.position.set(x, y, z);
      this.parts.add(thing);
      return thing;
    };
    const strip = (x: number, y: number, z: number, w: number, d: number, at: number, pulse = 0) => {
      const bar = new Mesh(new BoxGeometry(w, 0.06, d), new MeshBasicMaterial({ color: '#000000' }));
      add(bar, x, y, z);
      this.lamp(bar, at, 1, pulse);
      const wide = Math.max(w, d);
      const halo = glow('#000000', w === wide ? w * 1.25 : 2.2, d === wide ? d * 1.25 : 2.2);
      halo.rotation.x = -Math.PI / 2;
      add(halo, x, y + 0.05, z);
      this.lamp(halo, at, 0.55, pulse);
    };

    const ground = new Mesh(
      new PlaneGeometry(W, D),
      new MeshStandardMaterial({ map: sheet(look), metalness: 0.25, roughness: 0.62 }),
    );
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    add(ground);

    // Sockets: a tray per tile, with contacts under the card.
    const trays: Matrix4[] = [];
    const pins: Matrix4[] = [];
    for (let row = 0; row < 3; row++) {
      for (let col = 0; col < 4; col++) {
        const { x, z } = this.at(row, col);
        trays.push(spot(x, 0.1, z));
        for (let i = 0; i < 9; i++) pins.push(spot(x - 0.76 + i * 0.19, 0.225, z + 0.12));
      }
    }
    this.parts.add(many(new RoundedBoxGeometry(2.3, 0.2, 1.5, 2, 0.06), plastic(look.part), trays));
    this.parts.add(many(new BoxGeometry(0.08, 0.05, 0.42), metal('#c9a75a', 0.3), pins));

    // Memory on the right, four sticks with a light along the top.
    for (let i = 0; i < 4; i++) {
      const x = 8.6 + i * 1.05;
      const stick = new Mesh(new RoundedBoxGeometry(0.42, 2.1, 9.4, 2, 0.08), metal(look.metal, 0.35));
      stick.castShadow = true;
      add(stick, x, 1.05, -0.4);
      strip(x, 2.13, -0.4, 0.3, 9, 0.35 + i * 0.08, 0.6 + i * 0.4);
    }

    // Two finned heatsinks around the power stage.
    const fins: Matrix4[] = [];
    for (let i = 0; i < 26; i++) fins.push(spot(-11.6 + i * 0.36, 1.1, -7.4, 1, 1, 1));
    for (let i = 0; i < 20; i++) fins.push(spot(-13.2, 1.1, -5 + i * 0.36, 9, 1, 0.045));
    this.parts.add(many(new BoxGeometry(0.16, 1.7, 2.4), metal(look.metal, 0.3), fins));
    const bases = [spot(-7.1, 0.2, -7.4, 9.6, 1, 2.7), spot(-13.2, 0.2, -1.6, 1.8, 1, 7.6)];
    this.parts.add(many(new BoxGeometry(1, 0.35, 1), metal(look.metal, 0.5), bases));
    strip(-7.1, 0.12, -5.85, 9.4, 0.12, 0.2, 0.4);

    // Solid drive under its shield, left of the sockets.
    const shield = new Mesh(new RoundedBoxGeometry(2.5, 0.34, 7.4, 2, 0.1), metal(look.metal, 0.45));
    shield.castShadow = true;
    add(shield, -9.2, 0.32, 5.4);
    const print = new Mesh(
      new PlaneGeometry(6.6, 1.24),
      new MeshBasicMaterial({
        transparent: true,
        map: drawn(1024, 192, (pen) => {
          pen.font = `700 128px ${FONT}`;
          pen.textBaseline = 'middle';
          pen.fillStyle = look.print;
          pen.fillText('TEAMDEX', 20, 102);
        }),
      }),
    );
    print.rotation.set(-Math.PI / 2, 0, Math.PI / 2);
    add(print, -9.2, 0.5, 5.4);

    // The fan that cools it all, far right.
    const fan = new Group();
    const rim = new Mesh(new CylinderGeometry(3.4, 3.4, 0.9, 64, 1, true), metal(look.part, 0.5));
    rim.castShadow = true;
    fan.add(rim);
    const hub = new Mesh(new CylinderGeometry(0.95, 0.95, 1, 40), plastic(look.part));
    fan.add(hub);
    const blades = new Group();
    for (let i = 0; i < 9; i++) {
      const arm = new Group();
      const blade = new Mesh(new RoundedBoxGeometry(2.5, 0.07, 1.25, 2, 0.03), plastic(look.metal));
      blade.position.x = 2;
      blade.rotation.x = 0.55;
      arm.add(blade);
      arm.rotation.y = (i / 9) * Math.PI * 2;
      blades.add(arm);
    }
    fan.add(blades);
    this.fans.push(blades);
    const ring = new Mesh(new RingGeometry(3.12, 3.34, 72), new MeshBasicMaterial({ color: '#000000' }));
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.47;
    fan.add(ring);
    this.lamp(ring, 0.6, 1, 0.8);
    const halo = glow('#000000', 9.4, 9.4);
    halo.rotation.x = -Math.PI / 2;
    halo.position.y = 0.6;
    fan.add(halo);
    this.lamp(halo, 0.6, 0.28, 0.8);
    add(fan, 9.6, 0.9, -8.6);

    // Small parts: capacitors, coils and chips, out of the way of the sockets.
    const next = dice(23);
    const cans: Matrix4[] = [];
    const coils: Matrix4[] = [];
    const chips: Matrix4[] = [];
    const free = (x: number, z: number) =>
      (Math.abs(x) > 6.6 || Math.abs(z - HOME.z) > 5.2) &&
      !(x > 7.6 && x < 13 && z > -5.6 && z < 5) &&
      Math.hypot(x - 9.6, z + 8.6) > 4 &&
      !(x < -5 && z < -5) &&
      !(Math.abs(x) < 4.6 && z < -2.6 && z > -8) &&
      !(x < -7.6 && x > -10.9 && z > 1.2 && z < 9.6);
    for (let i = 0; i < 10; i++) cans.push(spot(-11 + i * 0.86, 0.5, -4.9));
    for (let i = 0; i < 8; i++) coils.push(spot(-11.6 + i * 1.1, 0.36, -3.9));
    while (cans.length < 60) {
      const x = (next() - 0.5) * 34;
      const z = (next() - 0.5) * 24;
      if (!free(x, z)) continue;
      const count = 1 + Math.floor(next() * 4);
      for (let i = 0; i < count; i++) cans.push(spot(x + i * 0.72, 0.4, z, 0.85, 0.8, 0.85));
    }
    while (chips.length < 70) {
      const x = (next() - 0.5) * 36;
      const z = (next() - 0.5) * 25;
      if (!free(x, z)) continue;
      chips.push(spot(x, 0.07, z, 0.35 + next() * 1.5, 1, 0.3 + next() * 1.1));
    }
    this.parts.add(many(new CylinderGeometry(0.29, 0.29, 0.9, 20), metal(look.metal, 0.3), cans));
    this.parts.add(many(new RoundedBoxGeometry(0.86, 0.7, 0.86, 2, 0.08), plastic(look.chip), coils));
    this.parts.add(many(new BoxGeometry(1, 0.14, 1), plastic(look.chip), chips));

    // What everyone aims at: the big chip on the enemy's side.
    const core = new Mesh(new RoundedBoxGeometry(5.4, 0.5, 2.5, 2, 0.1), metal(look.metal, 0.32));
    core.castShadow = true;
    add(core, HOME.x, 0.25, HOME.z - 6.5);
    const engraving = new Mesh(
      new PlaneGeometry(4.6, 1.15),
      new MeshBasicMaterial({
        transparent: true,
        map: drawn(1024, 256, (pen) => {
          pen.font = `700 112px ${FONT}`;
          pen.textAlign = 'center';
          pen.textBaseline = 'middle';
          pen.fillStyle = look === LOOKS.dark ? '#8d97a4' : '#59636f';
          pen.fillText('ENEMY SIDE', 512, 128);
        }),
      }),
    );
    engraving.rotation.x = -Math.PI / 2;
    add(engraving, HOME.x, 0.51, HOME.z - 6.5);
    strip(HOME.x, 0.12, HOME.z - 5.14, 5.2, 0.1, 0.1, 0.5);
  }

  /** The middle of a tile. */
  private at(row: number, col: number): { x: number; z: number } {
    return { x: HOME.x + (col - 1.5) * STEP.x, z: HOME.z + (row - 1) * STEP.z };
  }

  setLook(look: BoardLook): void {
    const { scene } = this.stage;
    const kind = LOOKS[look.dark ? 'dark' : 'light'];
    if (this.look?.dark !== look.dark) {
      this.build(kind);
      this.sun.intensity = kind.sun;
      this.sky.intensity = kind.sky;
      this.stage.renderer.toneMappingExposure = kind.exposure;
      scene.environmentIntensity = look.dark ? 0.32 : 0.55;
    }
    this.look = look;
    this.accent = new Color(look.accent);
    for (const light of this.shine) light.color.copy(this.accent);
    this.stage.renderer.shadowMap.needsUpdate = true;
  }

  /** Plugs the team in. Cards that stay keep their place, so nothing flickers. */
  setTeam(team: readonly BoardCard[]): void {
    const wanted = new Map(team.filter((c) => c.row < 3 && c.col < 4).map((c) => [c.id, c]));
    for (const [id, { card, key }] of this.cards) {
      const next = wanted.get(id);
      if (next && key === `${next.picture ?? ''} ${next.colour}`) continue;
      discard(card);
      this.cards.delete(id);
    }
    for (const c of wanted.values()) {
      let entry = this.cards.get(c.id);
      if (!entry) {
        entry = { card: makeCard(c), key: `${c.picture ?? ''} ${c.colour}`, lift: 5, row: c.row, col: c.col };
        entry.card.name = c.id;
        this.team.add(entry.card);
        this.cards.set(c.id, entry);
      }
      const { x, z } = this.at(c.row, c.col);
      entry.card.position.x = x;
      entry.card.position.z = z;
      entry.row = c.row;
      entry.col = c.col;
      entry.card.rotation.x = -0.42;
      this.number(entry.card, c.turn);
    }
    this.wire([...wanted.values()].filter((c) => c.turn > 0).sort((a, b) => a.turn - b.turn));
    this.stage.renderer.shadowMap.needsUpdate = true;
  }

  /** The corner tab that says when a card acts. */
  private number(card: Group, turn: number): void {
    const old = card.getObjectByName('turn');
    if (old) discard(old);
    if (turn === 0) return;
    const accent = `#${this.accent.getHexString()}`;
    const tab = new Mesh(
      new PlaneGeometry(0.46, 0.46),
      new MeshBasicMaterial({
        transparent: true,
        map: drawn(128, 128, (pen) => {
          pen.fillStyle = accent;
          pen.beginPath();
          pen.moveTo(0, 0);
          pen.lineTo(128, 0);
          pen.lineTo(128, 88);
          pen.lineTo(88, 128);
          pen.lineTo(0, 128);
          pen.fill();
          pen.fillStyle = '#0c0e11';
          pen.font = `700 96px ${FONT}`;
          pen.textAlign = 'center';
          pen.textBaseline = 'middle';
          pen.fillText(String(turn), 60, 68);
        }),
      }),
    );
    tab.name = 'turn';
    tab.position.set(-CARD.w / 2 + 0.31, CARD.h / 2 - 0.31, CARD.d / 2 + 0.012);
    card.add(tab);
  }

  /** Lays the line the turn runs along: from card to card in action order, then to the enemy. */
  private wire(order: readonly BoardCard[]): void {
    for (const part of [...this.wires.children]) discard(part);
    this.path = [];
    const stops = order.map((c) => this.at(c.row, c.col));
    if (stops.length === 0) return;
    const points: Vector3[] = [];
    const y = 0.03;
    const lane = 1.12;
    for (const [i, from] of stops.entries()) {
      const to = stops[i + 1] ?? { x: HOME.x, z: HOME.z - 5.1 - lane };
      // Down between the rows, along, and in: never under a card.
      if (i === 0) points.push(new Vector3(from.x, y, from.z + lane));
      const turnX = to.x;
      points.push(new Vector3(turnX, y, from.z + lane));
      points.push(new Vector3(turnX, y, to.z + lane));
    }
    this.path = points.filter((p, i) => i === 0 || p.distanceTo(points[i - 1] ?? p) > 0.01);
    const material = new MeshBasicMaterial({ color: this.accent.clone().multiplyScalar(0.42) });
    const at = new Object3D();
    const pieces: Matrix4[] = [];
    for (const [i, from] of this.path.entries()) {
      const to = this.path[i + 1];
      if (!to) break;
      at.position.copy(from).lerp(to, 0.5);
      at.scale.set(Math.abs(to.x - from.x) + 0.09, 1, Math.abs(to.z - from.z) + 0.09);
      at.updateMatrix();
      pieces.push(at.matrix.clone());
    }
    if (pieces.length > 0) this.wires.add(many(new BoxGeometry(1, 0.03, 1), material, pieces));
    for (const c of order) {
      const { x, z } = this.at(c.row, c.col);
      const under = glow(this.accent.clone().multiplyScalar(0.5), 3.4, 2.4);
      under.rotation.x = -Math.PI / 2;
      under.position.set(x, 0.05, z + 0.5);
      this.wires.add(under);
    }
  }

  /** Turns the PC on or off. `now` skips the show. */
  setPower(on: boolean, now = false): void {
    this.goal = on ? 1 : 0;
    if (now) this.power = this.goal;
  }
  /** Calm keeps the camera and the fan still and draws less often. */
  setCalm(calm: boolean, busy: boolean): void {
    this.calm = calm;
    // Behind an open window half the pictures are plenty.
    this.stage.limit = calm ? 12 : busy ? 30 : 60;
  }
  setCovered(covered: boolean): void {
    this.stage.covered = covered;
  }

  /** The pointer moved: the camera leans, and the card under it lifts. Answers which card that is. */
  point(x: number, y: number, free: boolean): string | null {
    this.aim.x = (x / innerWidth) * 2 - 1;
    this.aim.y = (y / innerHeight) * 2 - 1;
    const things = [...this.cards.values()].map((c) => c.card);
    this.hover = free ? (this.stage.under(x, y, things)?.name ?? null) : null;
    return this.hover;
  }

  private update(step: number, time: number): void {
    this.power =
      this.goal > this.power
        ? Math.min(this.goal, this.power + step / 2.4)
        : Math.max(this.goal, this.power - step / 0.7);
    const p = this.power;
    const { aim, accent, calm } = this;
    const { camera } = this.stage;

    for (const { material, at, strength, pulse } of this.lamps) {
      const on = Math.min(1, Math.max(0, (p - at) * 6));
      // Lamps flicker for a moment as they catch.
      const flicker = on > 0 && on < 1 && Math.sin(time * 70 + at * 90) < 0 ? 0.25 : 1;
      const breath = calm ? 1 : 0.82 + 0.18 * Math.sin(time * 1.3 - pulse * 2.2);
      material.color.copy(accent).multiplyScalar(on * strength * flicker * breath);
    }
    for (const light of this.shine) light.intensity = 26 * p;
    this.wires.visible = p > 0.72;

    const tall = camera.aspect < 0.9;
    const far = tall ? 1.75 : Math.max(1, 1.5 / camera.aspect);
    const sway = calm ? 0 : Math.sin(time * 0.16) * 0.5;
    aim.nowX = ease(aim.nowX, calm ? 0 : aim.x, 2.5, step);
    aim.nowY = ease(aim.nowY, calm ? 0 : aim.y, 2.5, step);
    const show = 1 - (1 - p) ** 3;
    const start = { x: -8, y: 3.4, z: 3.5 };
    camera.position.set(
      start.x + (sway + aim.nowX * 1.1 - start.x) * show,
      start.y + ((13.6 - aim.nowY * 0.6) * far - start.y) * show,
      start.z + (HOME.z + 11.2 * far - start.z) * show,
    );
    camera.lookAt(aim.nowX * 0.3, 0.2, HOME.z - 1.1 + (1 - show) * -4);

    if (!calm) for (const f of this.fans) f.rotation.y -= step * 9 * p;

    let moving = false;
    for (const [id, c] of this.cards) {
      const goal = id === this.hover ? 0.55 : 0;
      const next = ease(c.lift, goal, 7, step);
      if (Math.abs(next - c.lift) > 0.002) moving = true;
      c.lift = next;
      c.card.position.y = 0.2 + (CARD.h / 2) * Math.cos(0.42) + c.lift;
      c.card.visible = p > 0.45;
    }
    if (moving) this.stage.renderer.shadowMap.needsUpdate = true;

    // Sparks run the order, one after another.
    const length = this.path.length - 1;
    this.sparks.forEach((spark, i) => {
      spark.visible = p >= 1 && !calm && length > 0;
      if (!spark.visible) return;
      const along = ((time * 0.11 + i / this.sparks.length) % 1) * length;
      const from = this.path[Math.floor(along)];
      const to = this.path[Math.floor(along) + 1];
      if (!from || !to) return;
      spark.position.copy(from).lerp(to, along % 1);
      spark.position.y = 0.09;
      spark.material.color.copy(accent);
    });
  }

  dispose(): void {
    this.stage.dispose();
  }
}
