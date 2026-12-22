/** Short sounds made on the spot, so there are no sound files. Silent until the owner turns the volume up. */
const SOUNDS = {
  tick: { from: 880, to: 660, length: 0.05, wave: 'triangle' },
  open: { from: 330, to: 660, length: 0.12, wave: 'triangle' },
  close: { from: 520, to: 260, length: 0.1, wave: 'triangle' },
  place: { from: 180, to: 90, length: 0.09, wave: 'square' },
  good: { from: 660, to: 990, length: 0.18, wave: 'sine' },
  bad: { from: 220, to: 160, length: 0.2, wave: 'sawtooth' },
  start: { from: 110, to: 440, length: 0.7, wave: 'sine' },
} as const satisfies Record<string, { from: number; to: number; length: number; wave: OscillatorType }>;
export type Sound = keyof typeof SOUNDS;

let context: AudioContext | null = null;
let volume = 0;

export function setVolume(percent: number): void {
  volume = percent / 100;
}

export function play(name: Sound): void {
  if (volume === 0) return;
  context ??= new AudioContext();
  // A browser keeps sound off until the first click or key; then this wakes it.
  if (context.state === 'suspended') void context.resume();
  const { from, to, length, wave } = SOUNDS[name];
  const now = context.currentTime;
  const tone = context.createOscillator();
  const loudness = context.createGain();
  tone.type = wave;
  tone.frequency.setValueAtTime(from, now);
  tone.frequency.exponentialRampToValueAtTime(to, now + length);
  loudness.gain.setValueAtTime(0.12 * volume, now);
  loudness.gain.exponentialRampToValueAtTime(0.0001, now + length);
  tone.connect(loudness).connect(context.destination);
  tone.start(now);
  tone.stop(now + length);
}
