/** When the wall screen turns off. Times are "22:00", on the clock of the Pi. */
export interface Night {
  on: boolean;
  from: string;
  until: string;
}

const FIRST: Night = { on: true, from: '22:00', until: '06:00' };

const isTime = (value: unknown): value is string => typeof value === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);

/** What is saved, or the first hours if nothing usable is. `pi/wall-screen` has the same rules and the same first hours. */
export function readNight(data: Record<string, unknown> | undefined): Night {
  const { on, from, until } = data ?? {};
  return typeof on === 'boolean' && isTime(from) && isTime(until) && from !== until ? { on, from, until } : FIRST;
}
