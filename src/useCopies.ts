import { useCallback, useEffect, useState } from 'react';

const read = <T>(key: string): Record<string, Copy<T> | undefined> => {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null') ?? {};
  } catch {
    // Unreadable or blocked storage means that none are known yet.
    return {};
  }
};
interface Copy<T> { link: string; at: number; data: T }

/** What is behind each link: a copy on this device, read again after `fresh`. `load` gives null for an answer that must not replace a copy. */
export function useCopies<T>(key: string, items: { id: string; link: string }[] | undefined, load: (id: string) => Promise<T | null>, fresh: number, check: number) {
  const [copies, setCopies] = useState(() => read<T>(key));

  const remember = useCallback((id: string, link: string, data: T) => {
    setCopies((last) => {
      const next = { ...last, [id]: { link, at: Date.now(), data } };
      try {
        localStorage.setItem(key, JSON.stringify(next));
      } catch {
        // It still works until the app closes.
      }
      return next;
    });
  }, [key]);

  useEffect(() => {
    if (!items) return;
    const run = () => {
      if (document.visibilityState !== 'visible') return;
      const saved = read<T>(key);
      for (const { id, link } of items) {
        const copy = saved[id];
        const age = Date.now() - (copy?.at ?? 0);
        if (!link || (copy?.data && copy.link === link && age >= 0 && age < fresh)) continue;
        // After a failure the last copy stays, and Settings says so when it is old.
        load(id).then((data) => { if (data) remember(id, link, data); }, () => {});
      }
    };
    run();
    const timer = setInterval(run, check);
    document.addEventListener('visibilitychange', run);
    addEventListener('online', run);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', run);
      removeEventListener('online', run);
    };
  }, [key, items, load, remember, fresh, check]);

  const copyOf = useCallback(({ id, link }: { id: string; link: string }) => {
    const copy = copies[id];
    return link && copy?.data && copy.link === link ? copy : null;
  }, [copies]);
  return { copyOf, remember };
}
