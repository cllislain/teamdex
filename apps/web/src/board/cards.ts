import type { AppUnit } from '../units.ts';
import { shade } from './voxel.ts';

const SIZE = 320;
const EDGE = 12;

function paint(canvas: HTMLCanvasElement, unit: AppUnit, picture: HTMLImageElement | null): void {
  const c = canvas.getContext('2d');
  if (!c) return;
  const inner = SIZE - 2 * EDGE;
  c.clearRect(0, 0, SIZE, SIZE);
  c.save();
  c.fillStyle = unit.tint;
  c.beginPath();
  c.roundRect(0, 0, SIZE, SIZE, 26);
  c.fill();
  // Portraits fade out at their edges, so they stand on a darker shade of the character's own colour.
  c.beginPath();
  c.roundRect(EDGE, EDGE, inner, inner, 16);
  c.clip();
  c.fillStyle = shade(unit.tint);
  c.fillRect(0, 0, SIZE, SIZE);
  if (picture) {
    c.imageSmoothingQuality = 'high';
    c.drawImage(picture, EDGE, EDGE, inner, inner);
  }
  c.restore();
}

function paintInitials(canvas: HTMLCanvasElement, unit: AppUnit): void {
  const c = canvas.getContext('2d');
  if (!c) return;
  c.fillStyle = '#ffffff';
  c.font = '900 130px "Zen Maru Gothic", sans-serif';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText(initials(unit.costume), SIZE / 2, SIZE / 2 + 6);
}

/** The first letters of a costume's first two real words: "Adventurer of the Unknown" gives "AU". */
export const initials = (costume: string): string =>
  costume
    .split(/[\s-]+/)
    .filter((w) => w !== '' && !/^(?:of|the|and|a)$/i.test(w))
    .slice(0, 2)
    .map((w) => w.charAt(0).toUpperCase())
    .join('');

/** What a card shows right now. */
export type Face = 'frame' | 'portrait' | 'initials';

/**
 * One card per unit, made once and kept. A card starts as an empty frame and its portrait is painted onto that same card
 * when it arrives, so a piece never has to be replaced and can never end up with another picture.
 */
export class Cards {
  readonly faces = new Map<string, Face>();
  private readonly canvases = new Map<string, HTMLCanvasElement>();
  private readonly onPaint: (unitId: string) => void;

  constructor(onPaint: (unitId: string) => void) {
    this.onPaint = onPaint;
  }

  get(unit: AppUnit): HTMLCanvasElement {
    const ready = this.canvases.get(unit.id);
    if (ready) return ready;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = SIZE;
    this.canvases.set(unit.id, canvas);
    this.faces.set(unit.id, 'frame');
    paint(canvas, unit, null);
    if (unit.portrait === null) this.showInitials(canvas, unit);
    else void this.load(canvas, unit, unit.portrait);
    return canvas;
  }

  private showInitials(canvas: HTMLCanvasElement, unit: AppUnit): void {
    paintInitials(canvas, unit);
    this.faces.set(unit.id, 'initials');
  }

  private async load(canvas: HTMLCanvasElement, unit: AppUnit, address: string): Promise<void> {
    const picture = new Image();
    picture.src = address;
    try {
      await picture.decode();
      paint(canvas, unit, picture);
      this.faces.set(unit.id, 'portrait');
    } catch {
      this.showInitials(canvas, unit);
    }
    this.onPaint(unit.id);
  }
}
