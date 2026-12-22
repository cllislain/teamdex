interface Props {
  readonly value: number;
  readonly max: number;
  /** Leave out when the number stands beside it. */
  readonly label?: string;
}

/** A bar that fills up. */
export function Meter({ value, max, label }: Props) {
  const share = max > 0 ? Math.min(1, Math.max(0, value / max)) : 0;
  const said =
    label === undefined
      ? { 'aria-hidden': true }
      : { role: 'img', 'aria-label': `${label}: ${Math.round(share * 100)}%` };
  return (
    <span className="meter" {...said}>
      <span style={{ width: `${share * 100}%` }} />
    </span>
  );
}
