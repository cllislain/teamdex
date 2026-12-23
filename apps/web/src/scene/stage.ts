import {
  ACESFilmicToneMapping,
  Material,
  Mesh,
  PerspectiveCamera,
  PMREMGenerator,
  Raycaster,
  Scene,
  Texture,
  Vector2,
  WebGLRenderer,
  type Object3D,
} from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

export interface StageOptions {
  readonly canvas: HTMLCanvasElement;
  readonly exposure?: number;
  readonly shadows?: boolean;
  /** Drawn first, behind everything. */
  readonly behind?: { readonly scene: Scene; readonly camera: PerspectiveCamera };
  /** Runs before every picture. Times in seconds. */
  readonly update: (step: number, time: number) => void;
}

/** A canvas with a camera, light from a room, and a loop that rests whenever nobody can see it. */
export class Stage {
  readonly scene = new Scene();
  readonly camera = new PerspectiveCamera(36, 1, 0.1, 120);
  readonly renderer: WebGLRenderer;
  /** Frames a second at most. */
  limit = 60;
  private readonly watch: ResizeObserver;
  private readonly sight: IntersectionObserver;
  private seen = true;
  private readonly update: StageOptions['update'];
  private readonly behind: StageOptions['behind'];
  private readonly canvas: HTMLCanvasElement;
  private frame = 0;
  private last = 0;
  private time = 0;
  private awake = true;
  private slow = 0;
  private sharpness = Math.min(devicePixelRatio, 1.75);
  private readonly caster = new Raycaster();

  /** Throws when the browser cannot draw in 3D. */
  constructor({ canvas, exposure = 1, shadows = false, behind, update }: StageOptions) {
    this.behind = behind;
    this.canvas = canvas;
    this.update = update;
    this.renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    this.renderer.toneMapping = ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = exposure;
    this.renderer.shadowMap.enabled = shadows;
    this.renderer.setPixelRatio(this.sharpness);
    const room = new RoomEnvironment();
    const maker = new PMREMGenerator(this.renderer);
    this.scene.environment = maker.fromScene(room, 0.04).texture;
    maker.dispose();
    room.dispose();
    this.watch = new ResizeObserver(() => {
      this.fit();
    });
    this.watch.observe(canvas);
    // Scrolled away or in a hidden window: nobody sees it.
    this.sight = new IntersectionObserver((entries) => {
      this.seen = entries.at(-1)?.isIntersecting ?? true;
      this.wake();
    });
    this.sight.observe(canvas);
    this.fit();
    document.addEventListener('visibilitychange', this.wake);
    this.wake();
  }

  /** Rests while a window covers it. */
  set covered(covered: boolean) {
    this.awake = !covered;
    this.wake();
  }

  private readonly wake = (): void => {
    cancelAnimationFrame(this.frame);
    this.frame = 0;
    if (!this.awake || !this.seen || document.hidden) return;
    this.last = performance.now();
    this.frame = requestAnimationFrame(this.tick);
  };

  private readonly tick = (now: number): void => {
    this.frame = requestAnimationFrame(this.tick);
    const passed = now - this.last;
    if (passed < 1000 / this.limit - 2) return;
    this.last = now;
    // A slow PC gets a softer picture before it gets a slower one.
    // Slow means slower than asked for, which behind a window or in calm mode is not much.
    this.slow = passed > 1000 / this.limit + 18 ? this.slow + 1 : Math.max(0, this.slow - 1);
    if (this.slow > 40 && this.sharpness > 0.8) {
      this.sharpness = Math.max(0.8, this.sharpness - 0.35);
      this.renderer.setPixelRatio(this.sharpness);
      this.fit();
      this.slow = 0;
    }
    const step = Math.min(passed / 1000, 0.1);
    this.time += step;
    this.update(step, this.time);
    this.draw();
  };

  /** Draws one picture now, for when the loop rests. */
  draw(): void {
    const { renderer, behind } = this;
    if (behind) {
      renderer.autoClear = false;
      renderer.clear();
      renderer.render(behind.scene, behind.camera);
      renderer.clearDepth();
    }
    renderer.render(this.scene, this.camera);
  }

  private fit(): void {
    const { clientWidth: w, clientHeight: h } = this.canvas;
    if (w === 0 || h === 0) return;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    if (this.behind) {
      this.behind.camera.aspect = w / h;
      this.behind.camera.updateProjectionMatrix();
    }
    this.draw();
  }

  /** The first of `things` under a point on the screen. */
  under(x: number, y: number, things: Object3D[]): Object3D | null {
    const box = this.canvas.getBoundingClientRect();
    const at = new Vector2(((x - box.left) / box.width) * 2 - 1, 1 - ((y - box.top) / box.height) * 2);
    this.caster.setFromCamera(at, this.camera);
    let found = this.caster.intersectObjects(things, true)[0]?.object ?? null;
    while (found && !things.includes(found)) found = found.parent;
    return found;
  }

  dispose(): void {
    cancelAnimationFrame(this.frame);
    document.removeEventListener('visibilitychange', this.wake);
    this.watch.disconnect();
    this.sight.disconnect();
    discard(this.scene);
    this.scene.environment?.dispose();
    this.renderer.dispose();
  }
}

/** Frees what an object and everything in it keeps on the graphics card. */
export function discard(thing: Object3D): void {
  thing.traverse((part) => {
    if (!(part instanceof Mesh)) return;
    const mesh = part as Mesh;
    mesh.geometry.dispose();
    for (const material of [mesh.material].flat()) {
      for (const value of Object.values(material)) if (value instanceof Texture) value.dispose();
      if (material instanceof Material) material.dispose();
    }
  });
  thing.removeFromParent();
}

/** Moves a number towards a goal, the same at any frame rate. */
export const ease = (now: number, goal: number, speed: number, step: number): number =>
  goal + (now - goal) * Math.exp(-speed * step);
