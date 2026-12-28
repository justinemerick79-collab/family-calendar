import { useEffect, useState } from 'react';

/** State that goes back to `empty` this long after its last change. The time can depend on the value. */
export function useTemporary<T>(empty: T, time: number | ((value: T) => number)) {
  const [value, setValue] = useState(empty);
  const ms = typeof time === 'function' ? time(value) : time;
  useEffect(() => {
    if (value === empty) return;
    const id = setTimeout(() => setValue(empty), ms);
    return () => clearTimeout(id);
  }, [value, empty, ms]);
  return [value, setValue] as const;
}
