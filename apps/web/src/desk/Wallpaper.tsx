import { useEffect, useRef, useState } from 'react';
import type { Board, BoardCard } from '../scene/board.ts';

interface Props {
  readonly team: readonly BoardCard[];
  readonly accent: string;
  readonly dark: boolean;
  readonly calm: boolean;
  /** A window is open somewhere. */
  readonly busy: boolean;
  readonly power: boolean;
  /** Start with everything already running. */
  readonly instant: boolean;
  /** A window hides all of it. */
  readonly covered: boolean;
  readonly onPick: (unitId: string | null) => void;
}

/** The 3D desktop. It loads after the page, and stays away where the browser cannot draw it. */
export function Wallpaper({ team, accent, dark, calm, busy, power, instant, covered, onPick }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [board, setBoard] = useState<Board | null>(null);
  const [broken, setBroken] = useState(false);

  useEffect(() => {
    let live: Board | null = null;
    let gone = false;
    void Promise.all([
      import('../scene/board.ts'),
      document.fonts.load('600 20px "Chakra Petch"'),
      document.fonts.load('700 20px "Chakra Petch"'),
    ])
      .then(([{ Board }]) => {
        if (gone || !canvas.current) return;
        live = new Board(canvas.current);
        setBoard(live);
      })
      .catch((error: unknown) => {
        console.warn('The 3D desktop is off:', error);
        setBroken(true);
      });
    return () => {
      gone = true;
      live?.dispose();
      setBoard(null);
    };
  }, []);

  useEffect(() => {
    board?.setLook({ accent, dark });
    board?.setTeam(team);
  }, [board, accent, dark, team]);
  useEffect(() => {
    board?.setCalm(calm, busy);
  }, [board, calm, busy]);
  useEffect(() => {
    board?.setPower(power, instant);
  }, [board, power, instant]);
  useEffect(() => {
    board?.setCovered(covered);
  }, [board, covered]);
  useEffect(() => {
    if (!board) return;
    const move = (e: PointerEvent) => {
      const free = e.target === canvas.current && e.pointerType === 'mouse';
      const card = board.point(e.clientX, e.clientY, free);
      if (canvas.current) canvas.current.style.cursor = card === null ? '' : 'pointer';
    };
    addEventListener('pointermove', move, { passive: true });
    return () => {
      removeEventListener('pointermove', move);
    };
  }, [board]);

  if (broken) return null;
  return (
    <canvas
      ref={canvas}
      className={board ? 'wallpaper ready' : 'wallpaper'}
      aria-hidden="true"
      onClick={(e) => {
        const card = board?.point(e.clientX, e.clientY, true) ?? null;
        if (card !== null) onPick(card);
      }}
    />
  );
}
