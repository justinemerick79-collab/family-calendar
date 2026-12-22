import { useEffect, useState } from 'react';
import type { Backend } from './backend';
import type { ListName, Lists } from './lists';

/** A live shared list. `run` reports a refused change; offline changes just wait and are sent later. */
export function useList<N extends ListName>(backend: Backend, name: N) {
  const [items, setItems] = useState<Lists[N][]>();
  const [error, setError] = useState('');
  useEffect(() => backend.watchList(name, setItems, setError), [backend, name]);
  const run = (change: Promise<void>) => {
    setError('');
    change.catch((e: Error) => setError(e.message));
  };
  return { items, error, run };
}
