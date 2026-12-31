import { useEffect, useState } from 'react';
import { MINUTE } from './timers';

/**
 * The time, new only when a `step` begins. Each new time draws all that uses it again, and on the wall that is the full screen:
 * nothing there shows seconds, so a minute is enough. A shorter step is only for a part that needs it.
 */
export function useNow(step = MINUTE) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const isSame = (last: Date) => Math.floor(Date.now() / step) === Math.floor(last.getTime() / step);
    // Not one wait for the full step: after the computer sleeps, the time must be right in some seconds.
    const timer = setInterval(() => setNow((last) => (isSame(last) ? last : new Date())), Math.min(step, 5000));
    return () => clearInterval(timer);
  }, [step]);
  return now;
}
