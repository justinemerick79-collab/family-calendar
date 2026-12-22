import { useEffect, useRef, type KeyboardEvent, type ReactNode, type RefObject } from 'react';
import { createPortal } from 'react-dom';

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

/** A dialog. Its actions sit in the top bar so they never move when the wall keyboard opens or closes. */
export function Sheet({ title, onClose, action, children }: { title: string; onClose: () => void; action?: ReactNode; children: ReactNode }) {
  const panel = useRef<HTMLDivElement>(null);
  useDialog(panel);
  const closeOnEscape = (e: KeyboardEvent) => {
    if (e.key !== 'Escape') return;
    // React sends keys on to the sheet that opened this one, which must stay open.
    e.stopPropagation();
    onClose();
  };
  return createPortal(
    <div className="overlay">
      <div className="sheet" role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} ref={panel} onKeyDown={closeOnEscape}>
        <header>
          <button onClick={onClose}>Close</button>
          <h2>{title}</h2>
          {action ?? <span />}
        </header>
        <div className="sheet-body">{children}</div>
      </div>
    </div>,
    document.body,
  );
}
