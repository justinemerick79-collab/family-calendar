import { useSyncExternalStore } from 'react';

/** Room for the calendar and the sidebar together. styles.css uses the same width. */
const wide = matchMedia('(min-width: 901px)');
const watch = (changed: () => void) => {
  wide.addEventListener('change', changed);
  return () => wide.removeEventListener('change', changed);
};
export const useWide = () => useSyncExternalStore(watch, () => wide.matches);
