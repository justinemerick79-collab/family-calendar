import { useEffect, useState } from 'react';

/** State that goes back to `empty` this long after its last change. */
export function useTemporary<T>(empty: T, ms: number) {
  const [value, setValue] = useState(empty);
  useEffect(() => {
    if (value === empty) return;
    const id = setTimeout(() => setValue(empty), ms);
    return () => clearTimeout(id);
  }, [value, empty, ms]);
  return [value, setValue] as const;
}
