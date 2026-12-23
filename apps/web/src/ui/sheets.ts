import type { Unit } from '../units.ts';

/** Costumes on one sheet. More, and an AI that shrinks big pictures cannot read the names. */
export const PER_SHEET = 40;
const COLS = 8;
const CELL = { w: 190, h: 212, picture: 150 } as const;

const load = (src: string | null): Promise<HTMLImageElement | null> =>
  new Promise((done) => {
    if (src === null) {
      done(null);
      return;
    }
    const image = new Image();
    image.onload = () => {
      done(image);
    };
    image.onerror = () => {
      done(null);
    };
    image.src = src;
  });

/** A picture of portraits with their names, so an AI can tell who is on a screenshot without text. It never leaves this PC by itself. */
export async function makeSheet(units: readonly Unit[]): Promise<Blob | null> {
  const portraits = await Promise.all(units.map((u) => load(u.portrait)));
  const sheet = document.createElement('canvas');
  sheet.width = COLS * CELL.w;
  sheet.height = Math.ceil(units.length / COLS) * CELL.h;
  const pen = sheet.getContext('2d');
  if (!pen) return null;
  pen.fillStyle = '#ffffff';
  pen.fillRect(0, 0, sheet.width, sheet.height);
  pen.textAlign = 'center';
  units.forEach((u, i) => {
    const x = (i % COLS) * CELL.w;
    const y = Math.floor(i / COLS) * CELL.h;
    const left = x + (CELL.w - CELL.picture) / 2;
    pen.fillStyle = '#d5dfe8';
    pen.fillRect(left, y + 6, CELL.picture, CELL.picture);
    const portrait = portraits[i];
    if (portrait) pen.drawImage(portrait, left, y + 6, CELL.picture, CELL.picture);
    pen.fillStyle = '#141b24';
    pen.font = '700 19px "Reddit Sans Variable", sans-serif';
    pen.fillText(u.character, x + CELL.w / 2, y + 178, CELL.w - 8);
    pen.font = '500 17px "Reddit Sans Variable", sans-serif';
    pen.fillText(u.costume, x + CELL.w / 2, y + 199, CELL.w - 8);
  });
  return new Promise((done) => {
    sheet.toBlob(done, 'image/png');
  });
}
