/** Shorter than a frame, so scrolling and typing go on while something is being worked out. */
const TURN = 10;

/** Runs work that says how far it is, in short turns. Gives back null when it was stopped. */
export async function runSlowly<T>(
  work: Generator<number, T>,
  onProgress: (share: number) => void,
  stop: AbortSignal,
): Promise<T | null> {
  for (;;) {
    const end = performance.now() + TURN;
    let step = work.next();
    while (step.done !== true && performance.now() < end) step = work.next();
    if (step.done === true) return step.value;
    onProgress(step.value);
    await new Promise((next) => setTimeout(next));
    if (stop.aborted) return null;
  }
}
