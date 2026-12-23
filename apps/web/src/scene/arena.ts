import {
  BoxGeometry,
  Color,
  DirectionalLight,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  PointLight,
  ShadowMaterial,
  Sprite,
  SpriteMaterial,
  Vector3,
} from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { Backdrop } from './backdrop.ts';
import { dropCartridge, makeCartridge, type Label } from './cartridge.ts';
import { CARD, drawn, glow, makeCard, type BoardCard } from './card.ts';
import type { Place } from './places.ts';
import { discard, ease, Stage } from './stage.ts';

/** One thing to show: a card acts, or damage over time lands. */
export interface Step {
  readonly id: string;
  readonly kind: 'skill' | 'basic' | 'support' | 'tick' | 'skip';
  /** Damage of every hit. */
  readonly hits: readonly number[];
  readonly name: string;
}

const FONT = '"Dela Gothic One", sans-serif';
const STEP_X = 2.5;
const STEP_Z = 1.75;
const CORE = new Vector3(0, 1.98, -7.6);

export const short = (n: number): string =>
  n >= 1e6 ? `${(n / 1e6).toFixed(2)}M` : n >= 1e4 ? `${Math.round(n / 1000)}K` : Math.round(n).toLocaleString('en');

interface Flying {
  readonly thing: Sprite | Mesh<PlaneGeometry, MeshBasicMaterial>;
  readonly speed: Vector3;
  readonly pull: number;
  life: number;
  readonly full: number;
}

/** The battle in 3D: the team's cards on their tiles, taking turns at the boss. */
export class Arena {
  private readonly stage: Stage;
  private readonly backdrop = new Backdrop();
  private readonly team = new Group();
  private readonly core = new Group();
  private readonly light = new PointLight('#ffffff', 60, 22, 1.6);
  private readonly cards = new Map<string, { card: Group; home: Vector3 }>();
  private flying: Flying[] = [];
  private queue: readonly Step[] = [];
  private index = -1;
  private clock = 0;
  private landed = 0;
  private shake = 0;
  private accent = new Color('#ffffff');
  private still = false;
  private speed = 1;
  /** Told which step is showing, and -1 when all are done. */
  onStep: (index: number) => void = () => undefined;

  constructor(canvas: HTMLCanvasElement) {
    this.stage = new Stage({
      canvas,
      shadows: true,
      behind: this.backdrop,
      update: (step, time) => {
        this.backdrop.update(step, this.still, canvas.clientHeight);
        this.update(step * this.speed, time);
      },
    });
    this.stage.limit = 30;
    const { scene, camera } = this.stage;
    scene.environmentIntensity = 0.45;
    this.backdrop.setDim(0.62);
    camera.position.set(0, 9.5, 11.6);
    camera.lookAt(0, 0.7, -2.5);
    const sun = new DirectionalLight('#ffffff', 2.4);
    sun.position.set(-6, 12, 9);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    const eye = sun.shadow.camera;
    [eye.left, eye.right, eye.top, eye.bottom] = [-10, 10, 10, -10];
    sun.shadow.normalBias = 0.03;
    this.light.position.set(0, 3, -5);
    scene.add(sun, this.light, this.team, this.core);

    const steel = new MeshStandardMaterial({ color: '#d9d5cc', roughness: 0.55 });
    for (let row = 0; row < 3; row++) {
      for (let col = 0; col < 4; col++) {
        const tile = new Mesh(new RoundedBoxGeometry(STEP_X - 0.16, 0.18, STEP_Z - 0.14, 2, 0.06), steel);
        const { x, z } = this.at(row, col);
        tile.position.set(x, 0, z);
        tile.receiveShadow = true;
        scene.add(tile);
      }
    }
    // Only catches shadows, so the place shows through.
    const floor = new Mesh(new PlaneGeometry(60, 40), new ShadowMaterial({ opacity: 0.45 }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.2;
    floor.receiveShadow = true;
    scene.add(floor);
    const base = new Mesh(new RoundedBoxGeometry(6.4, 0.5, 3.4, 2, 0.12), steel);
    base.position.set(0, 0, CORE.z);
    base.receiveShadow = true;
    scene.add(base);

    this.core.position.copy(CORE);
    const line = new Mesh(new BoxGeometry(5.6, 0.05, 0.08), new MeshBasicMaterial({ color: '#ffffff' }));
    line.position.set(0, 0.27, CORE.z + 1.5);
    line.name = 'line';
    scene.add(line);
  }

  private at(row: number, col: number): Vector3 {
    return new Vector3((col - 1.5) * STEP_X, 0, 0.6 + row * STEP_Z - 0.9);
  }

  go(place: Place, url: string): void {
    void this.backdrop.go(place, url, true);
  }
  setSpeed(speed: number): void {
    this.speed = speed;
  }
  /** The boss is a cartridge as well, standing in a slot of its own. */
  setFoe(accent: string, foe: Label): void {
    this.accent = new Color(accent);
    for (const old of [...this.core.children]) dropCartridge(old);
    const boss = makeCartridge(foe);
    boss.scale.setScalar(4.9);
    boss.traverse((part) => {
      part.castShadow = true;
    });
    this.core.add(boss);
    this.light.color.set(foe.shell);
    const line = this.stage.scene.getObjectByName('line') as Mesh<BoxGeometry, MeshBasicMaterial> | undefined;
    line?.material.color.set(foe.shell);
  }

  setTeam(team: readonly BoardCard[]): void {
    for (const { card } of this.cards.values()) discard(card);
    this.cards.clear();
    // A 5 by 5 field is squeezed onto the same floor.
    for (const c of team) {
      const card = makeCard(c);
      card.scale.setScalar(0.78);
      card.rotation.x = -0.42;
      const home = this.at(c.row, c.col).setY(0.1 + (CARD.h / 2) * 0.78);
      card.position.copy(home);
      this.team.add(card);
      this.cards.set(c.id, { card, home });
    }
  }

  /** Shows steps one after another from the first. */
  play(steps: readonly Step[], still: boolean): void {
    this.still = still;
    this.queue = steps;
    this.index = -1;
    this.next();
  }
  stop(): void {
    this.queue = [];
    this.index = -1;
    for (const { card, home } of this.cards.values()) card.position.copy(home);
  }

  private next(): void {
    this.index++;
    // Between fights only snow and lamps move, and they are fine at half the pictures.
    this.stage.limit = this.index < this.queue.length ? 60 : 30;
    this.clock = 0;
    this.landed = 0;
    this.onStep(this.index < this.queue.length ? this.index : -1);
  }

  private launch(text: string, at: Vector3, colour: string, size: number): void {
    const label = new Sprite(
      new SpriteMaterial({
        transparent: true,
        depthTest: false,
        map: drawn(512, 128, (pen) => {
          let points = 92;
          do pen.font = `${points}px ${FONT}`;
          while (pen.measureText(text).width > 480 && (points -= 6) > 30);
          pen.textAlign = 'center';
          pen.textBaseline = 'middle';
          pen.lineWidth = 16;
          pen.lineJoin = 'round';
          pen.strokeStyle = '#1b1c20';
          pen.strokeText(text, 256, 66);
          pen.fillStyle = colour;
          pen.fillText(text, 256, 66);
        }),
      }),
    );
    label.position.copy(at);
    label.scale.set(size * 4, size, 1);
    label.renderOrder = 9;
    this.stage.scene.add(label);
    this.flying.push({
      thing: label,
      speed: new Vector3((Math.random() - 0.5) * 2.4, 3.2, 0),
      pull: 4.5,
      life: 1.1,
      full: 1.1,
    });
  }

  private burst(count: number): void {
    if (this.still) return;
    for (let i = 0; i < count; i++) {
      const bit = glow(this.accent, 0.55, 0.55);
      bit.position.copy(CORE).add(new Vector3((Math.random() - 0.5) * 1.6, (Math.random() - 0.5) * 1.6, 1.1));
      this.stage.scene.add(bit);
      const speed = new Vector3((Math.random() - 0.5) * 9, Math.random() * 6, Math.random() * 5);
      this.flying.push({ thing: bit, speed, pull: 12, life: 0.5, full: 0.5 });
    }
  }

  private update(step: number, time: number): void {
    this.shake = Math.max(0, this.shake - step * 2.4);
    const calm = this.still ? 0 : 1;
    this.core.position.x = CORE.x + Math.sin(time * 60) * 0.16 * this.shake * calm;
    // It rocks back when it is hit.
    this.core.rotation.set(-0.06 - this.shake * 0.2 * calm, Math.sin(time * 0.6) * 0.06 * calm, 0);

    for (const f of this.flying) {
      f.life -= step;
      f.speed.y -= f.pull * step;
      f.thing.position.addScaledVector(f.speed, step);
      f.thing.material.opacity = Math.min(1, Math.max(0, f.life / (f.full * 0.5)));
      if (f.thing instanceof Mesh) f.thing.quaternion.copy(this.stage.camera.quaternion);
    }
    for (const f of this.flying.filter((x) => x.life <= 0)) {
      if (f.thing instanceof Sprite) {
        f.thing.material.map?.dispose();
        f.thing.material.dispose();
        f.thing.removeFromParent();
      } else discard(f.thing);
    }
    this.flying = this.flying.filter((f) => f.life > 0);

    const now = this.queue[this.index];
    for (const [id, { card, home }] of this.cards) {
      const acts = now?.id === id && now.kind !== 'tick' && now.kind !== 'skip';
      const attack = acts && now.kind !== 'support' && this.clock < 0.75;
      const goal = attack ? new Vector3(home.x * 0.5, home.y + 0.9, -4.1) : home;
      const lift = acts && now.kind === 'support' && this.clock < 0.6 ? 0.9 : 0;
      card.position.x = ease(card.position.x, goal.x, 11, step);
      card.position.y = ease(card.position.y, goal.y + lift, 11, step);
      card.position.z = ease(card.position.z, goal.z, 11, step);
    }
    if (!now) return;
    this.clock += step;
    // Many hits land quickly, few hits land with a pause.
    const start = now.kind === 'tick' ? 0.05 : 0.28;
    const gap = Math.min(0.13, 0.7 / Math.max(1, now.hits.length));
    while (this.landed < now.hits.length && this.clock > start + this.landed * gap) {
      const damage = now.hits[this.landed] ?? 0;
      const big = now.hits.length === 1;
      if (damage > 0) {
        const at = CORE.clone().add(new Vector3((Math.random() - 0.5) * 3, 0.6 + Math.random(), 2));
        this.launch(short(damage), at, now.kind === 'tick' ? '#ffb09c' : '#ffffff', big ? 1.05 : 0.72);
        this.shake = big ? 1 : 0.55;
        this.burst(big ? 14 : 5);
      }
      this.landed++;
    }
    if (now.kind === 'support' && this.landed === 0 && this.clock > 0.2) {
      const from = this.cards.get(now.id)?.home;
      if (from) this.launch(now.name, from.clone().add(new Vector3(0, 1.8, 0)), '#f1eee8', 0.62);
      this.landed = 1;
    }
    const length = now.kind === 'skip' ? 0.1 : start + now.hits.length * gap + (now.kind === 'tick' ? 0.5 : 0.65);
    if (this.clock > length) this.next();
  }

  dispose(): void {
    for (const boss of [...this.core.children]) dropCartridge(boss);
    this.backdrop.dispose();
    this.stage.dispose();
  }
}
