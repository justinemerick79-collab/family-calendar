import { useEffect, useRef, type ReactNode } from 'react';

/** A dialog. Its actions sit in the top bar so they never move when the wall keyboard opens or closes. */
export function Sheet({ title, onClose, action, children }: { title: string; onClose: () => void; action?: ReactNode; children: ReactNode }) {
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    panel.current?.focus();
    return () => before?.focus();
  }, []);
  return (
    <div className="overlay">
      <div className="sheet" role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} ref={panel} onKeyDown={(e) => e.key === 'Escape' && onClose()}>
        <header>
          <button onClick={onClose}>Close</button>
          <h2>{title}</h2>
          {action ?? <span />}
        </header>
        <div className="sheet-body">{children}</div>
      </div>
    </div>
  );
}
