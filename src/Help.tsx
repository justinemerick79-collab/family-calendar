import { useState, type ReactNode } from 'react';
import { Sheet } from './Sheet';

/**
 * Words that explain, behind a "?" (owner, 2027-01-01). A screen has no sentence that says how to use it: what a person
 * can want to know more about is here. A tap on the card or next to it closes it.
 */
export function Help({ about, className = '', children }: { about: string; className?: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className={`help ${className}`.trim()} aria-label={`Help: ${about}`} onClick={() => setOpen(true)}>?</button>
      {open && <Sheet kind="card" title={about} onClose={() => setOpen(false)}><p className="help-text" onClick={() => setOpen(false)}>{children}</p></Sheet>}
    </>
  );
}
