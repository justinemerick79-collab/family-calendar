import { useState } from 'react';
import { useWide } from './useWide';

/** Closed or open, as this device was left. Phones have no sidebar to close. */
const KEY = 'family-calendar-sidebar';

export function useSidebar() {
  const [closed, setClosed] = useState(() => localStorage.getItem(KEY) === 'closed');
  const wide = useWide();
  const toggle = () => {
    setClosed(!closed);
    try {
      localStorage.setItem(KEY, closed ? 'open' : 'closed');
    } catch {
      // The change still works until the app closes.
    }
  };
  return { wide, closed: wide && closed, toggle };
}
