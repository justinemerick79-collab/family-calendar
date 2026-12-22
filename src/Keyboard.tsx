import { useEffect, useRef, useState } from 'react';

type Field = HTMLInputElement | HTMLTextAreaElement;
const isTextField = (el: EventTarget | null): el is Field =>
  el instanceof HTMLTextAreaElement || (el instanceof HTMLInputElement && el.type === 'text');

const LETTERS = ['1234567890', 'qwertyuiop', "asdfghjkl'", 'zxcvbnm,.?'];
const SYMBOLS = ['1234567890', '@#$%&*-+()', '/:;!?"\'=_~', '[]{}<>,.°€'];

/** Touch keyboard for the wall. It types into whichever text field has the focus. */
export function Keyboard() {
  const [field, setField] = useState<Field | null>(null);
  const [shift, setShift] = useState(false);
  const [symbols, setSymbols] = useState(false);
  const repeat = useRef<number | undefined>(undefined);

  useEffect(() => {
    let closing: number | undefined;
    const onFocus = (e: FocusEvent) => {
      if (!isTextField(e.target)) return;
      clearTimeout(closing);
      const target = e.target;
      // Keep the Pi's own on-screen keyboard, if there is one, out of the way.
      target.inputMode = 'none';
      setField(target);
      setSymbols(false);
      setShift(target.value === '');
      requestAnimationFrame(() => target.scrollIntoView({ block: 'nearest' }));
    };
    // Close a moment later, so the tap that took the focus away lands before anything moves.
    const onBlur = () => {
      closing = window.setTimeout(() => !isTextField(document.activeElement) && setField(null), 200);
    };
    document.addEventListener('focusin', onFocus);
    document.addEventListener('focusout', onBlur);
    return () => {
      clearTimeout(closing);
      document.removeEventListener('focusin', onFocus);
      document.removeEventListener('focusout', onBlur);
    };
  }, []);

  useEffect(() => {
    document.body.classList.toggle('keyboard-open', field !== null);
    return () => {
      clearInterval(repeat.current);
      document.body.classList.remove('keyboard-open');
    };
  }, [field]);

  if (!field) return null;

  function edit(text: string, back = 0) {
    if (!field) return;
    let start = field.selectionStart ?? field.value.length;
    const end = field.selectionEnd ?? start;
    if (back && start === end) start = Math.max(0, start - back);
    if (field.maxLength >= 0 && field.value.length - (end - start) + text.length > field.maxLength) return;
    field.setRangeText(text, start, end, 'end');
    field.dispatchEvent(new Event('input', { bubbles: true }));
    setShift(field.value === '' || /[.?!]\s$|\n$/.test(field.value.slice(0, field.selectionStart ?? undefined)));
  }
  const caret = (step: number) => {
    const at = Math.min(field.value.length, Math.max(0, (field.selectionStart ?? 0) + step));
    field.setSelectionRange(at, at);
  };
  const hold = (action: () => void) => {
    action();
    clearInterval(repeat.current);
    const began = Date.now();
    repeat.current = window.setInterval(() => Date.now() - began > 450 && action(), 70);
  };
  const key = (label: string, action: () => void, more: { name?: string; className?: string; holds?: boolean; pressed?: boolean } = {}) => (
    <button
      key={label}
      tabIndex={-1}
      className={more.className}
      aria-label={more.name}
      aria-pressed={more.pressed}
      onPointerDown={() => (more.holds ? hold(action) : action())}
    >
      {label}
    </button>
  );

  return (
    <div
      className="keyboard"
      role="group"
      aria-label="Keyboard"
      // Keep the focus, and so the typing position, in the text field.
      onMouseDown={(e) => e.preventDefault()}
      onPointerUp={() => clearInterval(repeat.current)}
      onPointerCancel={() => clearInterval(repeat.current)}
      onPointerLeave={() => clearInterval(repeat.current)}
      onContextMenu={(e) => e.preventDefault()}
    >
      {(symbols ? SYMBOLS : LETTERS).map((row, i) => (
        <div key={i}>
          {i === 3 && !symbols && key('⇧', () => setShift(!shift), { name: 'Shift', className: 'wide', pressed: shift })}
          {[...row].map((c) => {
            const char = shift && !symbols ? c.toUpperCase() : c;
            return key(char, () => edit(char));
          })}
          {i === 3 && key('⌫', () => edit('', 1), { name: 'Delete', className: 'wide', holds: true })}
        </div>
      ))}
      <div>
        {key(symbols ? 'ABC' : '#+=', () => setSymbols(!symbols), { className: 'wide' })}
        {key('◀', () => caret(-1), { name: 'Move left', holds: true })}
        {key('▶', () => caret(1), { name: 'Move right', holds: true })}
        {key('space', () => edit(' '), { className: 'space' })}
        {field instanceof HTMLTextAreaElement && key('⏎', () => edit('\n'), { name: 'New line', className: 'wide' })}
        {field instanceof HTMLInputElement && field.form && key('Add', () => field.form?.requestSubmit(), { className: 'wide' })}
        {key('Hide ▼', () => field.blur(), { name: 'Hide keyboard', className: 'wide primary' })}
      </div>
    </div>
  );
}
