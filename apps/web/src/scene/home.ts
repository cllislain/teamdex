import {
  Color,
  DirectionalLight,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  NeutralToneMapping,
  PlaneGeometry,
  type Group,
} from 'three';
import { Backdrop } from './backdrop.ts';
import { drawn } from './card.ts';
import { CARTRIDGE, dropCartridge, makeCartridge, printBack, type Back, type Label } from './cartridge.ts';
import type { Place } from './places.ts';
import { ease, Stage } from './stage.ts';

export interface HomeTeam {
  readonly id: string;
  readonly label: Label;
  readonly back: Back;
}
/** Where things are on the page. The cartridges stand wherever the page leaves room for them. */
export interface Spots {
  readonly shelf: ReadonlyMap<string, DOMRect>;
  readonly stage: DOMRect | null;
  readonly slot: DOMRect | null;
}
interface Pose {
  x: number;
  y: number;
  size: number;
  rx: number;
  ry: number;
  rz: number;
}
interface Entry {
  readonly body: Group;
  readonly shadow: Mesh<PlaneGeometry, MeshBasicMaterial>;
  readonly key: string;
  hasBack: boolean;
  readonly now: Pose;
  /** Seconds until it may move, so they arrive one after another. */
  wait: number;
}

const VIEW = 24;
/** The console's home: a place behind, cartridges in front. */
export class HomeScene {
  private readonly stage: Stage;
  private readonly backdrop = new Backdrop();
  private readonly entries = new Map<string, Entry>();
  private readonly lamp = new DirectionalLight('#ffffff', 1.4);
  private readonly blot = drawn(128, 128, (pen) => {
    const fade = pen.createRadialGradient(64, 64, 8, 64, 64, 64);
    fade.addColorStop(0, 'rgba(0,0,0,.75)');
    fade.addColorStop(1, 'rgba(0,0,0,0)');
    pen.fillStyle = fade;
    pen.fillRect(0, 0, 128, 128);
  });
  private teams: readonly HomeTeam[] = [];
  private chosen = '';
  private seated = false;
  private turned = false;
  /** Seconds since it started going in. */
  private going = 0;
  private landed = true;
  private hot: string | null = null;
  private calm = false;
  private busyUntil = 0;
  private fresh = true;
  private aim = { x: 0, y: 0 };
  private readonly spots: () => Spots;
  private readonly onSeat: () => void;

  /** Throws when the browser cannot draw in 3D. */
  constructor(canvas: HTMLCanvasElement, spots: () => Spots, onSeat: () => void) {
    this.spots = spots;
    this.onSeat = onSeat;
    this.backdrop.setShade(1);
    this.stage = new Stage({
      canvas,
      behind: this.backdrop,
      update: (step, time) => {
        this.update(step, time);
      },
    });
    const { scene, camera, renderer } = this.stage;
    renderer.toneMapping = NeutralToneMapping;
    scene.environmentIntensity = 0.42;
    camera.fov = VIEW;
    camera.near = 100;
    camera.far = 9000;
    camera.updateProjectionMatrix();
    const sun = new DirectionalLight('#ffffff', 2);
    sun.position.set(-0.5, 0.9, 1);
    this.lamp.position.set(1, -0.2, 0.5);
    scene.add(sun, this.lamp);
  }

  go(place: Place, url: string, now: boolean): void {
    void this.backdrop.go(place, url, now);
  }
  setTeams(teams: readonly HomeTeam[], chosen: string): void {
    this.teams = teams;
    this.chosen = chosen;
    this.stir();
    const shell = teams.find((t) => t.id === chosen)?.label.shell;
    if (shell !== undefined) this.lamp.color = new Color(shell).lerp(new Color('#ffffff'), 0.45);
  }
  /** In the slot while a window is open; out of it at home. */
  setSeated(seated: boolean): void {
    if (this.seated === seated) return;
    this.seated = seated;
    this.going = 0;
    this.landed = !seated;
    this.backdrop.setDim(seated ? 0.8 : 1);
    this.stir();
  }
  /** Shows the back of the chosen one. */
  setTurned(turned: boolean): void {
    this.turned = turned;
    this.stir();
  }
  setCalm(calm: boolean): void {
    this.calm = calm;
    this.pace();
  }
  /** Slower behind a window: the glass has to be blurred again for every picture. */
  private pace(): void {
    const isBusy = performance.now() < this.busyUntil;
    this.stage.limit = this.calm ? 20 : isBusy ? 60 : 30;
  }
  /** Something moves for a moment. Snow and lamps alone are fine at half the pictures. */
  private stir(): void {
    this.busyUntil = performance.now() + 2500;
    this.pace();
  }
  setHot(id: string | null): void {
    this.hot = id;
    this.stir();
  }
  setCovered(covered: boolean): void {
    this.stage.covered = covered;
  }
  /** Fades to black, for the power button. */
  setLit(lit: boolean): void {
    this.backdrop.setDim(lit ? (this.seated ? 0.8 : 1) : 0);
    if (!lit) {
      for (const id of [...this.entries.keys()]) this.drop(id);
      this.teams = [];
    }
    this.fresh = true;
  }
  point(x: number, y: number): void {
    this.aim = { x: (x / innerWidth) * 2 - 1, y: (y / innerHeight) * 2 - 1 };
    this.backdrop.point(this.aim.x, this.aim.y);
    // Behind a window the cartridges are away, so the pointer moves nothing but the view.
    if (!this.seated) this.stir();
  }

  private drop(id: string): void {
    const entry = this.entries.get(id);
    if (!entry) return;
    dropCartridge(entry.body);
    entry.shadow.geometry.dispose();
    entry.shadow.material.dispose();
    entry.shadow.removeFromParent();
    this.entries.delete(id);
  }

  private goal(id: string, spots: Spots, time: number): Pose | null {
    const sway = this.calm ? 0 : 1;
    const { aim } = this;
    if (id === this.chosen) {
      const { stage, slot } = spots;
      if (this.seated && slot) {
        const size = slot.width * 0.92;
        const above = slot.top - size * 0.42;
        // First over the slot, then down into it.
        const down = this.going > 0.34;
        return { x: slot.left + slot.width / 2, y: down ? slot.top + size * 0.24 : above, size, rx: 0, ry: 0, rz: 0 };
      }
      if (stage && stage.width > 0) {
        const size = Math.min(stage.width, stage.height / CARTRIDGE.h) * 0.9;
        return {
          x: stage.left + stage.width / 2,
          y: stage.top + stage.height / 2 + Math.sin(time * 0.9) * 7 * sway,
          size,
          rx: aim.y * 0.22 * sway,
          ry: (this.turned ? Math.PI : 0) + (aim.x * 0.42 - 0.16 + Math.sin(time * 0.55) * 0.09) * sway,
          rz: Math.sin(time * 0.43) * 0.012 * sway,
        };
      }
    }
    const rect = spots.shelf.get(id);
    if (!rect || rect.width === 0) return null;
    // The shelf goes down out of sight while a window is open.
    const lift = this.seated ? -rect.height * 2.2 : id === this.hot ? 9 : 0;
    return {
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 2 - lift,
      size: rect.width * (id === this.hot ? 0.97 : 0.92),
      rx: 0,
      ry: id === this.hot ? aim.x * 0.25 : 0,
      rz: 0,
    };
  }

  private update(step: number, time: number): void {
    const { scene, camera, renderer } = this.stage;
    const { clientWidth: w, clientHeight: h } = renderer.domElement;
    if (h === 0) return;
    this.backdrop.update(step, this.calm, h * renderer.getPixelRatio());
    // One unit is one pixel of the page, at the depth the cartridges stand.
    camera.position.set(0, 0, h / 2 / Math.tan(MathUtils.degToRad(VIEW / 2)));
    this.going += step;
    this.pace();
    const spots = this.spots();
    const ids = new Set(this.teams.map((t) => t.id));
    for (const id of [...this.entries.keys()]) if (!ids.has(id)) this.drop(id);

    this.teams.forEach((team, i) => {
      const goal = this.goal(team.id, spots, time);
      const isOut = !goal || goal.x < -w * 0.5 || goal.x > w * 1.5;
      if (isOut) {
        this.drop(team.id);
        return;
      }
      const key = JSON.stringify([team.label, team.back]);
      let entry = this.entries.get(team.id);
      if (entry && entry.key !== key) {
        const { now } = entry;
        this.drop(team.id);
        entry = this.add(team, key, now, 0);
      }
      // On the first day they drop in from above, one by one.
      entry ??= this.add(
        team,
        key,
        { ...goal, y: this.seated ? goal.y : this.fresh && !this.calm ? -goal.size : goal.y + 30 },
        this.fresh && !this.seated ? 0.25 + Math.min(i, 9) * 0.07 : 0,
      );
      if (entry.wait > 0) {
        entry.wait -= step;
        entry.body.visible = false;
        entry.shadow.visible = false;
        return;
      }
      const { now, body, shadow } = entry;
      body.visible = true;
      shadow.visible = true;
      const isChosen = team.id === this.chosen;
      if (isChosen && this.turned && !entry.hasBack) {
        printBack(body, team.back, team.label.shell);
        entry.hasBack = true;
      }
      const speed = this.calm ? 60 : isChosen && this.seated && this.going > 0.34 ? 20 : 8.5;
      for (const k of ['x', 'y', 'size', 'rx', 'ry', 'rz'] as const) now[k] = ease(now[k], goal[k], speed, step);
      const depth = isChosen ? 220 : 0;
      // Nearer things look bigger, so they shrink by as much.
      const near = 1 - depth / camera.position.z;
      body.position.set((now.x - w / 2) * near, (h / 2 - now.y) * near, depth);
      body.scale.setScalar(now.size * near);
      body.rotation.set(now.rx, now.ry, now.rz);
      shadow.position.set((now.x - w / 2) * near, (h / 2 - now.y - now.size * 0.13) * near, depth - now.size * 0.3);
      shadow.scale.set(now.size * 1.34, now.size * 1.02, 1);
      shadow.material.opacity = isChosen && this.seated ? 0 : 0.62;
      if (isChosen && this.seated && !this.landed && this.going > 0.34 && Math.abs(now.y - goal.y) < 5) {
        this.landed = true;
        this.onSeat();
      }
    });
    if (this.teams.length > 0 && this.entries.size > 0) this.fresh = false;
    scene.visible = this.entries.size > 0;
  }

  private add(team: HomeTeam, key: string, now: Pose, wait: number): Entry {
    const body = makeCartridge(team.label);
    const shadow = new Mesh(
      new PlaneGeometry(1, 1),
      new MeshBasicMaterial({ map: this.blot, transparent: true, depthWrite: false }),
    );
    const entry: Entry = { body, shadow, key, hasBack: false, now: { ...now }, wait };
    this.stage.scene.add(shadow, body);
    this.entries.set(team.id, entry);
    return entry;
  }

  dispose(): void {
    for (const id of [...this.entries.keys()]) this.drop(id);
    this.blot.dispose();
    this.backdrop.dispose();
    this.stage.dispose();
  }
}
