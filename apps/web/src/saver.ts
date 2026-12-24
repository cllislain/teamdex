import type { Save } from './save.ts';

export type SaveStatus = 'saved' | 'saving' | 'failed';

const WAIT = 300;
const RETRY = 3000;

/** Sends changes to the save file: a moment after the last one, one at a time, and again until it works. */
export class Saver {
  private next: Save | null = null;
  private busy = false;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private readonly send: (save: Save) => Promise<boolean>;
  private readonly report: (status: SaveStatus) => void;
  private readonly wait: number;

  /** `send` answers whether the save arrived. Without a wait, the first change goes out at once. */
  constructor(send: (save: Save) => Promise<boolean>, report: (status: SaveStatus) => void, wait = WAIT) {
    this.send = send;
    this.report = report;
    this.wait = wait;
  }

  /** The newest version not known to be saved, or null when everything is. */
  get unsaved(): Save | null {
    return this.next;
  }

  change(save: Save): void {
    this.next = save;
    this.report('saving');
    if (this.wait === 0) void this.run();
    else this.plan(this.wait);
  }

  private plan(delay: number): void {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => void this.run(), delay);
  }

  private async run(): Promise<void> {
    const save = this.next;
    if (save === null || this.busy) return;
    this.busy = true;
    const arrived = await this.send(save).catch(() => false);
    this.busy = false;
    if (!arrived) {
      this.report('failed');
      this.plan(RETRY);
    } else if (this.next === save) {
      this.next = null;
      this.report('saved');
    } else {
      this.plan(0);
    }
  }
}
