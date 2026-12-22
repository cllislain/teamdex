import { Color, DirectionalLight, Fog, Group, Mesh, MeshStandardMaterial, PlaneGeometry, PointLight } from 'three';
import { makeCard, type CardFace } from './card.ts';
import { discard, ease, Stage } from './stage.ts';

export interface GalleryCard extends CardFace {
  readonly id: string;
}

/** How many cards stand on each side of the one in front. */
const SIDE = 7;

/** A shelf of cards. The one in the middle faces you and turns with the pointer. */
export class GalleryScene {
  private readonly stage: Stage;
  private readonly shelf = new Group();
  private readonly shown = new Map<number, Group>();
  private readonly light = new PointLight('#ffffff', 40, 14, 1.6);
  private cards: readonly GalleryCard[] = [];
  private at = 0;
  private goal = 0;
  private lean = { x: 0, y: 0 };

  constructor(canvas: HTMLCanvasElement) {
    this.stage = new Stage({
      canvas,
      update: (step, time) => {
        this.update(step, time);
      },
    });
    const { scene, camera } = this.stage;
    scene.environmentIntensity = 0.5;
    // The colour of --stage.
    scene.fog = new Fog('#0b0d10', 6, 13);
    camera.position.set(0, 0.5, 6.4);
    camera.lookAt(0, 0.05, 0);
    const sun = new DirectionalLight('#ffffff', 2);
    sun.position.set(-3, 5, 6);
    this.light.position.set(0, -0.4, 2.6);
    const floor = new Mesh(
      new PlaneGeometry(60, 14),
      new MeshStandardMaterial({ color: '#14171c', metalness: 0.7, roughness: 0.32 }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -1.32;
    scene.add(sun, this.light, floor, this.shelf);
  }

  setAccent(accent: string): void {
    this.light.color = new Color(accent);
  }
  setCards(cards: readonly GalleryCard[], index: number): void {
    for (const card of this.shown.values()) discard(card);
    this.shown.clear();
    this.cards = cards;
    this.goal = index;
    this.at = index;
  }
  go(index: number, still: boolean): void {
    this.goal = index;
    if (still || Math.abs(this.at - index) > SIDE) this.at = index;
  }
  point(x: number, y: number): void {
    this.lean = { x, y };
  }

  private update(step: number, time: number): void {
    this.at = ease(this.at, this.goal, 8, step);
    for (const [i, card] of this.shown) {
      if (Math.abs(i - this.at) <= SIDE + 1) continue;
      discard(card);
      this.shown.delete(i);
    }
    const from = Math.max(0, Math.ceil(this.at - SIDE));
    const to = Math.min(this.cards.length - 1, Math.floor(this.at + SIDE));
    for (let i = from; i <= to; i++) {
      const face = this.cards[i];
      if (!face) continue;
      let card = this.shown.get(i);
      if (!card) {
        card = makeCard(face);
        this.shown.set(i, card);
        this.shelf.add(card);
      }
      const away = i - this.at;
      const near = Math.max(0, 1 - Math.abs(away));
      const side = Math.sign(away) * Math.min(1, Math.abs(away));
      card.position.set(side * 1.25 + away * 0.78, near * 0.12, near * 2.2 - Math.abs(away) * 0.18);
      card.rotation.y = side * -0.95 + near * (this.lean.x * 0.5 + Math.sin(time * 0.7) * 0.05);
      card.rotation.x = near * this.lean.y * 0.3;
    }
  }

  dispose(): void {
    this.stage.dispose();
  }
}
