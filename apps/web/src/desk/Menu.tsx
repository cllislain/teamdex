import { useLayoutEffect, useRef, useState } from 'react';
import { Icon, type Sign } from './icons.tsx';

export interface Item {
  readonly name: string;
  readonly sign: Sign;
  readonly run: () => void;
}
export interface MenuAt {
  readonly x: number;
  readonly y: number;
  /** What it is about. */
  readonly title?: string;
  readonly items: readonly Item[];
}

/** The menu of a right click, or of the menu key. It stays on the screen and listens to the arrow keys. */
export function Menu({ menu, onClose }: { menu: MenuAt; onClose: () => void }) {
  const list = useRef<HTMLUListElement>(null);
  const [at, setAt] = useState({ x: menu.x, y: menu.y });
  useLayoutEffect(() => {
    const box = list.current?.getBoundingClientRect();
    if (!box) return;
    setAt({
      x: Math.min(menu.x, innerWidth - box.width - 8),
      y: Math.max(8, Math.min(menu.y, innerHeight - box.height - 8)),
    });
    const back = document.activeElement;
    list.current?.querySelector('button')?.focus({ preventScroll: true });
    return () => {
      if (back instanceof HTMLElement && back.isConnected) back.focus({ preventScroll: true });
    };
  }, [menu]);
  return (
    <ul
      ref={list}
      className="context"
      role="menu"
      aria-label={menu.title ?? 'Menu'}
      style={{ left: at.x, top: at.y }}
      onKeyDown={(e) => {
        const by = { ArrowDown: 1, ArrowUp: -1 }[e.key];
        if (by === undefined) return;
        e.preventDefault();
        const all = [...e.currentTarget.querySelectorAll('button')];
        const now = all.indexOf(document.activeElement as HTMLButtonElement);
        all[(now + by + all.length) % all.length]?.focus();
      }}
    >
      {menu.title !== undefined && (
        <li className="context-title" role="none">
          {menu.title}
        </li>
      )}
      {menu.items.map(({ name, sign, run }) => (
        <li key={name} role="none">
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onClose();
              run();
            }}
          >
            <Icon sign={sign} /> {name}
          </button>
        </li>
      ))}
    </ul>
  );
}
