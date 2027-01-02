import { useEffect, useState } from 'react';
import type { Backend } from './backend';
import type { StarSettings } from './stars';

/** The star settings (`settings/stars`): the bonus numbers, who spends, and the picks. Undefined until they are known: then no bonus is given or taken back. */
export function useStars(backend: Backend) {
  const [settings, setSettings] = useState<StarSettings>();
  useEffect(() => backend.watchStars(setSettings), [backend]);
  return settings;
}
