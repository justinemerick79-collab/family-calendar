import { useEffect, useLayoutEffect, useRef, type KeyboardEvent, type ReactNode, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import { useCloseWhenLeft } from './left';

/** Moves the focus into a dialog. Nothing behind it can be tapped or reached with Tab until it closes. */
export function useDialog(panel: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    // A sheet can already be open below the timer, and it must stay blocked or free as it was.
    const behind = [...document.querySelectorAll<HTMLElement>('.layout, .overlay')].filter((el) => !el.inert && !el.contains(panel.current));
    behind.forEach((el) => (el.inert = true));
    panel.current?.focus();
    return () => {
      behind.forEach((el) => (el.inert = false));
      before?.focus();
    };
  }, [panel]);
}

/** Where the last tap was, so that a card can open next to it. A tap inside a dialog does not count: the next card stays in the same place. */
let tapped: DOMRect | undefined;
addEventListener('click', ({ target }) => {
  if (!(target instanceof Element) || target.closest('[role=dialog]')) return;
  const thing = target.closest('.chip') ?? target.closest('.cell, .week-day') ?? target.closest('button');
  tapped = thing?.getBoundingClientRect();
}, true);

const SPACE = 12;

/** Puts a card at the right of the tapped thing, or at its left, and always fully on the screen.
 * It covers the clock and today's events only if there is no other place. styles.css ignores this on phones. */
function usePlace(panel: RefObject<HTMLElement | null>, isCard: boolean) {
  useLayoutEffect(() => {
    const el = panel.current;
    if (!el || !isCard) return;
    const place = () => {
      const { offsetWidth: width, offsetHeight: height } = el;
      const center = (innerWidth - width) / 2;
      const right = tapped ? tapped.right + SPACE : center;
      const fits = (edge: number) => right + width + SPACE <= edge;
      const sidebar = document.querySelector('.sidebar')?.getBoundingClientRect().left ?? innerWidth;
      // Next to the whole sidebar, not to the thing in it: the clock is at the left of the weather.
      const left = tapped ? Math.min(tapped.left, sidebar) - SPACE - width : center;
      const x = fits(sidebar) ? right : left >= SPACE ? left : fits(innerWidth) ? right : center;
      el.style.setProperty('--x', `${Math.max(0, x)}px`);
      el.style.setProperty('--y', `${Math.max(SPACE, Math.min(tapped?.top ?? SPACE, innerHeight - height - SPACE))}px`);
    };
    place();
    // More words can make it longer.
    const observer = new ResizeObserver(place);
    observer.observe(el);
    return () => observer.disconnect();
  }, [panel, isCard]);
}

/**
 * A dialog. Its shape says what it is for:
 * - `panel`, at the right: to add or change something. Only its buttons close it, so that no typed words are lost.
 * - `card`, next to the tapped thing: to look, or to choose. A tap outside closes it.
 * - `ask`, in the center: a question before something is lost. A tap outside means no.
 * `help` is a "?" next to the title.
 * The actions are at the top, so they never move when the wall keyboard opens or closes.
 * On the wall it closes when nobody touches it for some minutes, but not with `stays`: then its owner closes it.
 */
export function Sheet({ kind = 'panel', title, onClose, action, help, stays, children }: { kind?: 'panel' | 'card' | 'ask'; title: string; onClose: () => void; action?: ReactNode; help?: ReactNode; stays?: boolean; children: ReactNode }) {
  const panel = useRef<HTMLDivElement>(null);
  useDialog(panel);
  usePlace(panel, kind === 'card');
  useCloseWhenLeft(stays ? null : onClose);
  const closeOnEscape = (e: KeyboardEvent) => {
    if (e.key !== 'Escape') return;
    // React sends keys on to the sheet that opened this one, which must stay open.
    e.stopPropagation();
    onClose();
  };
  return createPortal(
    <div className={`overlay ${kind}`} onClick={(e) => kind !== 'panel' && e.target === e.currentTarget && onClose()}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} ref={panel} onKeyDown={closeOnEscape}>
        <header>
          {kind !== 'ask' && <button onClick={onClose}>Close</button>}
          {help ? <div className="titled"><h2>{title}</h2>{help}</div> : <h2>{title}</h2>}
          {action ?? (kind === 'panel' && <span />)}
        </header>
        <div className="sheet-body">{children}</div>
      </div>
    </div>,
    document.body,
  );
}
