import { DirectionalLight, Group, NeutralToneMapping } from 'three';
import { Backdrop } from './backdrop.ts';
import { dropCartridge, makeCartridge, type Label } from './cartridge.ts';
import type { Place } from './places.ts';
import { ease, Stage } from './stage.ts';

export interface GalleryCard extends Label {
  readonly id: string;
}

/** How many cartridges stand on each side of the one in front. */
const SIDE = 5;

/** A row of cartridges. The one in the middle faces you and turns with the pointer. */
export class GalleryScene {
  private readonly stage: Stage;
  private readonly shelf = new Group();
  private readonly shown = new Map<number, Group>();
  private readonly backdrop = new Backdrop();
  private still = false;
  private first = true;
  private lift = 0;
  private cards: readonly GalleryCard[] = [];
  private at = 0;
  private goal = 0;
  private lean = { x: 0, y: 0 };

  constructor(canvas: HTMLCanvasElement) {
    this.stage = new Stage({
      canvas,
      behind: this.backdrop,
      update: (step, time) => {
        this.backdrop.update(step, this.still, canvas.clientHeight);
        this.update(step, time);
      },
    });
    const { scene, camera, renderer } = this.stage;
    renderer.toneMapping = NeutralToneMapping;
    scene.environmentIntensity = 0.42;
    this.backdrop.setDim(0.62);
    camera.position.set(0, 0.35, 6.4);
    camera.lookAt(0, 0.05, 0);
    const sun = new DirectionalLight('#ffffff', 2);
    sun.position.set(-3, 5, 6);
    scene.add(sun, this.shelf);
  }

  /** The room behind takes after whoever is in front. */
  visit(place: Place, url: string): void {
    void this.backdrop.go(place, url, this.still || this.first);
    this.first = false;
  }
  setStill(still: boolean): void {
    this.still = still;
  }
  setCards(cards: readonly GalleryCard[], index: number): void {
    for (const card of this.shown.values()) dropCartridge(card);
    this.shown.clear();
    this.cards = cards;
    this.goal = index;
    this.at = index;
  }
  go(index: number): void {
    this.goal = index;
    if (this.still || Math.abs(this.at - index) > SIDE) this.at = index;
  }
  /** Which card is under a point on the screen. */
  cardAt(x: number, y: number): number | null {
    const found = this.stage.under(x, y, [...this.shown.values()]);
    for (const [i, card] of this.shown) if (card === found) return i;
    return null;
  }
  /** The one in front jumps up for a moment, as its booklet comes out. */
  hop(): void {
    this.lift = 1;
  }
  point(x: number, y: number): void {
    this.lean = { x, y };
    this.backdrop.point(x, y);
  }

  private update(step: number, time: number): void {
    // On a narrow window it steps back until the one in front fits.
    const { camera } = this.stage;
    camera.position.z = 1.5 + 4.9 * Math.max(1, 1.2 / camera.aspect);
    this.at = ease(this.at, this.goal, 8, step);
    this.lift = ease(this.lift, 0, 5, step);
    for (const [i, card] of this.shown) {
      if (Math.abs(i - this.at) <= SIDE + 1) continue;
      dropCartridge(card);
      this.shown.delete(i);
    }
    const from = Math.max(0, Math.ceil(this.at - SIDE));
    const to = Math.min(this.cards.length - 1, Math.floor(this.at + SIDE));
    for (let i = from; i <= to; i++) {
      const face = this.cards[i];
      if (!face) continue;
      let card = this.shown.get(i);
      if (!card) {
        card = makeCartridge(face);
        card.scale.setScalar(2.9);
        this.shown.set(i, card);
        this.shelf.add(card);
      }
      const away = i - this.at;
      const near = Math.max(0, 1 - Math.abs(away));
      const side = Math.sign(away) * Math.min(1, Math.abs(away));
      card.position.set(
        side * 1.75 + away * 0.92,
        near * (0.1 + Math.sin(this.lift * Math.PI) * 0.22),
        near * 1.5 - Math.abs(away) * 0.2,
      );
      card.rotation.y = side * -0.95 + near * (this.lean.x * 0.5 + Math.sin(time * 0.7) * 0.05);
      card.rotation.x = near * this.lean.y * 0.3;
    }
  }

  dispose(): void {
    for (const card of this.shown.values()) dropCartridge(card);
    this.backdrop.dispose();
    this.stage.dispose();
  }
}
