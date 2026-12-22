/** The chance of at least `copies` hits in `draws` draws. With a guarantee, every so many draws give one for certain. */
export function chanceOf(copies: number, draws: number, rate: number, guarantee: number): number {
  const sure = guarantee > 0 ? Math.floor(draws / guarantee) : 0;
  const need = copies - sure;
  if (need <= 0) return 1;
  // Draws that end in a guaranteed copy are not lucky ones too.
  const free = draws - sure;
  if (rate >= 1) return free >= need ? 1 : 0;
  if (rate <= 0 || free < need) return 0;
  // 1 minus the chance of fewer than `need`, each term made from the one before it.
  let term = (1 - rate) ** free;
  let fewer = 0;
  for (let k = 0; k < need; k++) {
    fewer += term;
    term *= ((free - k) / (k + 1)) * (rate / (1 - rate));
  }
  return Math.min(1, Math.max(0, 1 - fewer));
}

/** The fewest draws that reach a chance, or null when no sensible number does. */
export function drawsFor(chance: number, copies: number, rate: number, guarantee: number): number | null {
  for (let draws = copies; draws <= 5000; draws++) {
    if (chanceOf(copies, draws, rate, guarantee) >= chance) return draws;
  }
  return null;
}
