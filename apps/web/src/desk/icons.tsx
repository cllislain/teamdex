import type { ReactNode } from 'react';

/** Every sign teamdex uses, drawn on a 24 by 24 grid. */
const SIGNS = {
  characters: (
    <>
      <circle cx="12" cy="7.5" r="4.5" />
      <path d="M3 21c0-4.6 4-7 9-7s9 2.4 9 7z" />
    </>
  ),
  costumes: <path d="M8 3 2 6.5 4.2 11 7 9.8V21h10V9.8l2.8 1.2L22 6.5 16 3a4 4 0 0 1-8 0z" />,
  skills: <path d="M13.5 1.5 4 13.5h6.2L8.5 22.5 20 9.5h-6.8z" />,
  mine: <path d="M4 2h16v20H4zm3 3v7h10V5zm9.2 9.3L10.9 19.6 8 16.7l-1.4 1.4 4.3 4.3 6.7-6.7z" />,
  gear: <path d="M12 2 3.5 5v6.5c0 5 3.6 8.8 8.5 10.5 4.9-1.7 8.5-5.5 8.5-10.5V5zM11 7h2v4h4v2h-4v4h-2v-4H7v-2h4z" />,
  teams: <path d="M3 4h5v7H3zm6.5 0h5v7h-5zM16 4h5v7h-5zM3 13h5v7H3zm6.5 0h5v7h-5zM16 13h5v7h-5z" />,
  maker: (
    <path d="m13.6 8.2 2.2 2.2L5.2 21 3 18.8zM15 6.8 17.2 9l1.6-1.6-2.2-2.2zM6.5 2l1 2.7 2.7 1-2.7 1-1 2.8-1-2.8-2.7-1 2.7-1zm13 10 .9 2.4 2.4.9-2.4.9-.9 2.4-.9-2.4-2.4-.9 2.4-.9z" />
  ),
  lineups: (
    <path d="M7 2h10v2h4v4c0 2.6-1.9 4.6-4.5 5a5 5 0 0 1-3 2.7V18H17v3H7v-3h3.5v-2.3a5 5 0 0 1-3-2.7C4.9 12.6 3 10.6 3 8V4h4zm0 4H5v2c0 1.2.8 2.3 2 2.7zm10 4.7c1.2-.4 2-1.5 2-2.7V6h-2z" />
  ),
  battle: (
    <path d="M2 2h5l5 5 5-5h5v5l-5.6 5.6 2.3 2.3 1.6-1.6 1.7 1.7-2.5 2.5 2.5 2.5-2 2-2.5-2.5L15 22l-1.7-1.7 1.6-1.6-2.9-2.9-2.9 2.9 1.6 1.6L9 22l-2.5-2.5L4 22l-2-2 2.5-2.5L2 15l1.7-1.7 1.6 1.6 2.3-2.3L2 7z" />
  ),
  damage: (
    <path d="M5 2h14v20H5zm2.5 2.5v4h9v-4zM7.5 11v2h2v-2zm3.5 0v2h2v-2zm3.5 0v2h2v-2zm-7 3.5v2h2v-2zm3.5 0v2h2v-2zm3.5 0v5h2v-5zM7.5 18v1.5h5.5V18z" />
  ),
  tiers: <path d="M3 3h18v4H3zm0 5.5h13v4H3zM3 14h9v4H3zm0 5.5h5V22H3z" />,
  pulls: <path d="m12 1.5 3.1 7.1 7.4.7-5.6 5 1.7 7.5L12 17.9l-6.6 3.9 1.7-7.5-5.6-5 7.4-.7z" />,
  today: (
    <path d="M7 1.5h2.5V4h5V1.5H17V4h4v17.5H3V4h4zM5.5 9v10h13V9zm5.3 8.2L7.3 13.7 9 12l1.8 1.8 4.2-4.2 1.7 1.7z" />
  ),
  codes: (
    <path d="M2 5h20v4.5a2.5 2.5 0 0 0 0 5V19H2v-4.5a2.5 2.5 0 0 0 0-5zm12.5 2v2h1.5V7zm0 4v2h1.5v-2zm0 4v2h1.5v-2z" />
  ),
  files: <path d="M5 2h10l5 5v15H5zm9 1.5V8h4.5zM8 11v1.7h9V11zm0 3.5v1.7h9v-1.7zM8 18v1.7h6V18z" />,
  gallery: (
    <path d="M2 6h2v13H2zm3.5-2h2v17h-2zM9 2h13v20H9zm2.5 14.5h8L16.5 11l-2.3 3.2-1-1.3zM13 5.5a1.7 1.7 0 1 0 0 3.4 1.7 1.7 0 0 0 0-3.4z" />
  ),
  memory: <path d="M3 3h8v8H3zm10 0h8v8h-8zM3 13h8v8H3zm14 0a4 4 0 1 1 0 8 4 4 0 0 1 0-8zM5.5 5.5v3h3v-3z" />,
  terminal: <path d="M2 3h20v18H2zm3.3 4L9 10.7 5.3 14.4 7 16.1l5.4-5.4L7 5.3zM12.5 14v2.2H19V14z" />,
  guide: <path d="M2 3.5c3.5 0 6.8.5 9 2v15c-2.2-1.5-5.5-2-9-2zm20 0c-3.5 0-6.8.5-9 2v15c2.2-1.5 5.5-2 9-2z" />,
  settings: (
    <path d="M3 5h8.2a3 3 0 0 1 5.6 0H21v2h-4.2a3 3 0 0 1-5.6 0H3zm0 6h2.2a3 3 0 0 1 5.6 0H21v2H10.8a3 3 0 0 1-5.6 0H3zm0 6h10.2a3 3 0 0 1 5.6 0H21v2h-2.2a3 3 0 0 1-5.6 0H3z" />
  ),
  bin: <path d="M9 2h6v2h6v2.5H3V4h6zM4.5 8h15l-1.2 14H5.7zM9 10.5V19h1.7v-8.5zm4.3 0V19H15v-8.5z" />,
  search: (
    <path d="M10 2a8 8 0 0 1 6.3 12.9l5.7 5.7-1.9 1.9-5.7-5.7A8 8 0 1 1 10 2zm0 2.7a5.3 5.3 0 1 0 0 10.6 5.3 5.3 0 0 0 0-10.6z" />
  ),
  power: <path d="M10.7 1.5h2.6V12h-2.6zM6.6 4.3l1.6 2.1a6.6 6.6 0 1 0 7.6 0l1.6-2.1a9.2 9.2 0 1 1-10.8 0z" />,
  sound: (
    <path d="M2 8.5h4.5L12 3.5v17l-5.5-5H2zM14.5 8a5 5 0 0 1 0 8zm2-4a9 9 0 0 1 0 16v-2.4a6.9 6.9 0 0 0 0-11.2z" />
  ),
  mute: (
    <path d="M2 8.5h4.5L12 3.5v17l-5.5-5H2zM22 9.2 20.3 7.5 18 9.8l-2.3-2.3L14 9.2l2.3 2.3-2.3 2.3 1.7 1.7 2.3-2.3 2.3 2.3 1.7-1.7-2.3-2.3z" />
  ),
  close: <path d="m5.6 4 6.4 6.4L18.4 4 20 5.6 13.6 12l6.4 6.4-1.6 1.6-6.4-6.4L5.6 20 4 18.4l6.4-6.4L4 5.6z" />,
  hide: <path d="M4 15h16v2.3H4z" />,
  full: <path d="M4 4h16v16H4zm2.3 2.3v11.4h11.4V6.3z" />,
  free: <path d="M8 3h13v13h-4v5H3V8h5zm2.3 2.3V8H17v5.7h1.7V5.3zm-5 5v8.4h9.4v-8.4z" />,
  up: <path d="m12 4 8 9h-5v7H9v-7H4z" />,
  down: <path d="m12 20-8-9h5V4h6v7h5z" />,
  back: <path d="m4 12 9-8v5h7v6h-7v5z" />,
  next: <path d="m20 12-9 8v-5H4V9h7V4z" />,
  star: <path d="m12 1.5 3.1 7.1 7.4.7-5.6 5 1.7 7.5L12 17.9l-6.6 3.9 1.7-7.5-5.6-5 7.4-.7z" />,
  desk: <path d="M2 3h20v14h-8.5v2H17v2H7v-2h3.5v-2H2zm2.3 2.3v9.4h15.4V5.3z" />,
  left: <path d="M3 4h18v16H3zm9.5 2.3v11.4h6.2V6.3z" />,
} as const satisfies Record<string, ReactNode>;

export type Sign = keyof typeof SIGNS;

export const Icon = ({ sign, className = '' }: { sign: Sign; className?: string }) => (
  <svg className={`sign ${className}`} viewBox="0 0 24 24" fillRule="evenodd" aria-hidden="true" focusable="false">
    {SIGNS[sign]}
  </svg>
);

/** The maker's mark: a cartridge with a T on its label. */
export const Mark = () => (
  <svg className="sign" viewBox="0 0 24 24" fillRule="evenodd" aria-hidden="true" focusable="false">
    <path d="M3.5 2h17A1.5 1.5 0 0 1 22 3.5V18h-2.5v4h-15v-4H2V3.5A1.5 1.5 0 0 1 3.5 2zM6 5v3h4.4v7h3.2V8H18V5z" />
  </svg>
);
