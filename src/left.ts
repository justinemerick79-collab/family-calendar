import { useEffect, useRef, useState } from 'react';
import { isWall } from './wall';

/** A window on the wall that nobody touches for this long closes. It covers the calendar, and an open window holds back updates. */
const LEFT_MS = 5 * 60_000;

let lastTouch = Date.now();
const touched = () => (lastTouch = Date.now());
addEventListener('pointerdown', touched, true);
addEventListener('keydown', touched, true);

/** The open forms with something in them that is not saved. */
const unsaved = new Set<object>();

/** For a form: while `value` is not the same as at the start, no window closes by itself. `start` is only for a form that can start again. */
export function useUnsaved(value: unknown, start?: unknown) {
  const text = JSON.stringify(value);
  const [first] = useState(text);
  const changed = text !== (start === undefined ? first : JSON.stringify(start));
  useEffect(() => {
    if (!changed) return;
    const form = {};
    unsaved.add(form);
    return () => void unsaved.delete(form);
  }, [changed]);
}

/** Closes a forgotten window on the wall. Null = it does not close here. */
export function useCloseWhenLeft(onClose: (() => void) | null) {
  // The latest one: a new `onClose` comes with each drawing, and must not start the wait again.
  const latest = useRef(onClose);
  useEffect(() => void (latest.current = onClose));
  useEffect(() => {
    if (!isWall()) return;
    const id = setInterval(() => {
      // Not while a timer is in the center, above this window.
      if (!latest.current || Date.now() - lastTouch < LEFT_MS || unsaved.size || document.querySelector('.timer-pop')) return;
      // The wall keyboard closes only when its field loses the focus.
      if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
      latest.current();
    }, 5000);
    return () => clearInterval(id);
  }, []);
}
