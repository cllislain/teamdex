import * as THREE from 'three';
import type { SavedTeam } from '../save.ts';
import { slotAt, type Tile } from '../team-rules.ts';
import type { AppUnit } from '../units.ts';
import { Cards } from './cards.ts';
import { BOARD_COLORS } from './colors.ts';
import { Stage, type View } from './stage.ts';

/** Everything the board shows. */
export interface BoardModel {
  readonly team: SavedTeam;
  readonly units: ReadonlyMap<string, AppUnit>;
  readonly carry: string | null;
  /** The buff whose givers are lifted. */
  readonly raised: string | null;
  readonly view: View;
  readonly theme: 'light' | 'dark';
}

/** What the player did. The page changes the team and calls `update`. */
export interface BoardEvents {
  readonly place: (unitId: string, tile: Tile) => void;
  readonly takeOff: (unitId: string) => void;
  readonly select: (unitId: string) => void;
  readonly canPlace: (unitId: string, tile: Tile) => boolean;
  readonly dragging: (unitId: string | null) => void;
}

interface Pointer {
  readonly clientX: number;
  readonly clientY: number;
}
interface Drag {
  readonly unitId: string;
  readonly fromList: boolean;
  /** From the pointer to the piece, so it does not jump to the pointer. */
  readonly offset: THREE.Vector3;
  tile: Tile | null;
}
interface Press extends Pointer {
  readonly pointerId: number;
  readonly unitId: string | null;
  readonly yaw: number;
  readonly pitch: number;
  turning: boolean;
}

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));
const sameTile = (a: Tile | null, b: Tile | null) => a?.row === b?.row && a?.col === b?.col;

/** The 3D board: shows the team, and turns pointer moves into changes. */
export class Board {
  readonly element = document.createElement('div');
  readonly stage: Stage;
  readonly cards: Cards;
  private events: BoardEvents | null = null;
  private model: BoardModel | null = null;
  private theme: 'light' | 'dark' | null = null;
  private drag: Drag | null = null;
  private press: Press | null = null;
  private listPress: (Pointer & { readonly pointerId: number; readonly unitId: string }) | null = null;
  private listPointer: number | null = null;
  private dragEnded = -Infinity;

  /** null when this browser cannot show 3D; the page then shows a plain grid. */
  static create(): Board | null {
    try {
      const board = new Board();
      // Lets the checks in `apps/web/checks` look at what the board draws. Left out of the real app.
      if (import.meta.env.MODE === 'checks') Object.assign(globalThis, { teamdexBoard: board });
      return board;
    } catch (error) {
      console.warn('3D is not available, showing the flat grid.', error);
      return null;
    }
  }

  private constructor() {
    this.element.className = 'board3d';
    this.stage = new Stage(this.element);
    this.cards = new Cards((unitId) => {
      this.stage.repaint(unitId);
    });
    const calm = matchMedia('(prefers-reduced-motion: reduce)');
    this.stage.reduced = calm.matches;
    calm.addEventListener('change', () => {
      this.stage.reduced = calm.matches;
    });
    this.listen();
  }

  /** A click that ends a drag from the list is not a tap. */
  get justDragged(): boolean {
    return performance.now() - this.dragEnded < 300;
  }

  /** Puts the board into the page. `onFrame` runs after every drawn frame. Returns how to take it out again. */
  attach(host: HTMLElement, onFrame: () => void): () => void {
    host.prepend(this.element);
    this.stage.onFrame = onFrame;
    this.stage.draw();
    return () => {
      this.stage.onFrame = () => undefined;
      this.element.remove();
    };
  }

  update(model: BoardModel, events: BoardEvents): void {
    this.model = model;
    this.events = events;
    if (model.theme !== this.theme) {
      this.theme = model.theme;
      this.stage.setColors(BOARD_COLORS[model.theme]);
    }
    this.stage.setView(model.view);
    this.sync();
    if (model.carry === null && !this.drag) this.stage.mark(null);
  }

  /** Lights up the tile a carried unit would land on. */
  preview(unitId: string, tile: Tile | null): void {
    this.stage.mark(tile, tile !== null && this.events?.canPlace(unitId, tile) === true);
  }

  /** The player pressed a unit in the list; moving far enough lifts it off. */
  pressList(unitId: string, e: Pointer & { readonly pointerId: number; readonly button: number }): void {
    if (e.button !== 0 || this.drag) return;
    this.listPointer = e.pointerId;
    this.listPress = { pointerId: e.pointerId, unitId, clientX: e.clientX, clientY: e.clientY };
  }

  /** Cancels a drag. Returns false when there was none. */
  cancelDrag(): boolean {
    if (!this.drag) return false;
    this.endDrag(true);
    return true;
  }

  private onTeam(unitId: string): boolean {
    return this.model?.team.slots.some((s) => s.unitId === unitId) === true;
  }

  /** The only way a piece gets onto the board, so each one always comes with its own card. */
  private show(unitId: string): void {
    const unit = this.model?.units.get(unitId);
    if (unit && !this.stage.pieces.has(unitId)) this.stage.add(unit, this.cards.get(unit));
  }

  private sync(): void {
    if (!this.model) return;
    const { team, units, raised, view } = this.model;
    for (const id of [...this.stage.pieces.keys()]) {
      if (!this.onTeam(id) && this.drag?.unitId !== id) this.stage.remove(id);
    }
    for (const slot of team.slots) {
      this.show(slot.unitId);
      if (this.drag?.unitId === slot.unitId) continue;
      const waits = team.held.includes(slot.unitId);
      const gives = raised !== null && units.get(slot.unitId)?.kit?.buffs.includes(raised) === true;
      this.stage.settle(slot.unitId, slot, { lying: view === 'top' || waits, dim: waits, lift: gives ? 0.32 : 0 });
    }
    this.stage.setOrder(team.slots.map((s) => s.unitId).filter((id) => !team.held.includes(id)));
  }

  private startDrag(unitId: string, e: Pointer, fromList: boolean): void {
    this.show(unitId);
    const ground = this.stage.groundAt(e.clientX, e.clientY) ?? new THREE.Vector3();
    const at = this.stage.grab(unitId, fromList ? ground : null);
    this.drag = { unitId, fromList, offset: at.sub(ground), tile: null };
    this.events?.dragging(unitId);
    this.moveDrag(e);
  }

  private moveDrag(e: Pointer): void {
    const { drag, model } = this;
    const ground = this.stage.groundAt(e.clientX, e.clientY);
    if (!drag || !model || !ground) return;
    const point = ground.add(drag.offset);
    this.stage.carryTo(drag.unitId, point);
    const tile = this.stage.tileAt(point);
    if (sameTile(tile, drag.tile)) return;
    drag.tile = tile;
    this.sync();
    this.preview(drag.unitId, tile);
    // The neighbour glides to the tile it would get.
    const mine = model.team.slots.find((s) => s.unitId === drag.unitId);
    const there = tile && slotAt(model.team, tile);
    if (mine && there && there.unitId !== drag.unitId) {
      const waits = model.team.held.includes(there.unitId);
      this.stage.settle(there.unitId, mine, { lying: model.view === 'top' || waits, dim: waits });
    }
  }

  private endDrag(cancelled: boolean): void {
    const { drag } = this;
    if (!drag) return;
    this.drag = null;
    this.dragEnded = performance.now();
    this.stage.mark(null);
    if (!cancelled && drag.tile) this.events?.place(drag.unitId, drag.tile);
    else if (!cancelled && !drag.fromList) this.events?.takeOff(drag.unitId);
    this.events?.dragging(null);
    // Sends the piece home when nothing changed, or away when it never got a place.
    this.sync();
  }

  private listen(): void {
    const { element, stage } = this;
    element.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || !e.isPrimary) return;
      this.press = {
        pointerId: e.pointerId,
        clientX: e.clientX,
        clientY: e.clientY,
        unitId: stage.pieceAt(e.clientX, e.clientY),
        yaw: stage.yaw,
        pitch: stage.pitch,
        turning: false,
      };
      element.setPointerCapture(e.pointerId);
    });
    // On touch, a finger that starts on a piece drags it; anywhere else the page scrolls.
    element.addEventListener(
      'touchstart',
      (e) => {
        if (this.press?.unitId) e.preventDefault();
      },
      { passive: false },
    );
    element.addEventListener('pointermove', (e) => {
      this.moveOnBoard(e);
    });
    element.addEventListener('pointerup', (e) => {
      this.releaseOnBoard(e, false);
    });
    element.addEventListener('pointercancel', (e) => {
      this.releaseOnBoard(e, true);
    });
    addEventListener('pointermove', (e) => {
      this.moveFromList(e);
    });
    addEventListener('pointerup', (e) => {
      this.releaseFromList(e, false);
    });
    addEventListener('pointercancel', (e) => {
      this.releaseFromList(e, true);
    });
  }

  private moveOnBoard(e: PointerEvent): void {
    const { press, stage } = this;
    const carry = this.model?.carry ?? null;
    if (!press) {
      if (e.pointerType !== 'mouse' || this.drag) return;
      this.element.style.cursor = stage.pieceAt(e.clientX, e.clientY) === null ? 'default' : 'grab';
      if (carry !== null) this.preview(carry, stage.tileAt(stage.groundAt(e.clientX, e.clientY)));
      return;
    }
    if (e.pointerId !== press.pointerId) return;
    if (this.drag) {
      this.moveDrag(e);
      return;
    }
    const dx = e.clientX - press.clientX;
    const dy = e.clientY - press.clientY;
    if (Math.hypot(dx, dy) < 6 && !press.turning) return;
    if (press.unitId !== null && carry === null && !press.turning) {
      this.startDrag(press.unitId, press, false);
      this.moveDrag(e);
    } else if (stage.view === 'desk') {
      press.turning = stage.turned = true;
      stage.yaw = clamp(press.yaw - dx * 0.004, -0.55, 0.55);
      if (e.pointerType === 'mouse') stage.pitch = clamp(press.pitch + dy * 0.004, 0.55, 1.15);
      stage.draw();
    }
  }

  private releaseOnBoard(e: PointerEvent, cancelled: boolean): void {
    const { press, stage } = this;
    if (press?.pointerId !== e.pointerId) return;
    this.press = null;
    if (this.drag) {
      this.endDrag(cancelled);
      return;
    }
    if (press.turning || cancelled) return;
    const carry = this.model?.carry ?? null;
    const tile = stage.tileAt(stage.groundAt(e.clientX, e.clientY));
    if (carry !== null && tile) this.events?.place(carry, tile);
    else if (press.unitId !== null) this.events?.select(press.unitId);
  }

  private moveFromList(e: PointerEvent): void {
    if (e.pointerId !== this.listPointer) return;
    if (this.drag?.fromList) {
      this.moveDrag(e);
      return;
    }
    const from = this.listPress;
    if (!from) return;
    const dx = e.clientX - from.clientX;
    const dy = e.clientY - from.clientY;
    // A finger moving sideways scrolls the list; moving up lifts the unit off it.
    if (Math.hypot(dx, dy) < 8 || (e.pointerType !== 'mouse' && Math.abs(dx) > Math.abs(dy))) return;
    this.listPress = null;
    if (!this.onTeam(from.unitId)) this.startDrag(from.unitId, e, true);
  }

  private releaseFromList(e: PointerEvent, cancelled: boolean): void {
    if (e.pointerId !== this.listPointer) return;
    this.listPointer = null;
    this.listPress = null;
    if (this.drag?.fromList) this.endDrag(cancelled);
  }
}
