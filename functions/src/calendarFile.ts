import type { SchoolDate } from './types.js';

export interface FileEntry { title: string; about: string; from: string; to: string }

const dayOf = (text: string | undefined) => /^(\d{4})(\d\d)(\d\d)$/.exec(text ?? '')?.slice(1).join('-');
const before = (day: string) => new Date(Date.parse(day) - 86_400_000).toISOString().slice(0, 10);

/** The all-day entries of a calendar file (iCal). An entry with a time, such as a meeting, is left out. `to` is the last day, not the day after. */
export function readCalendarFile(file: string): FileEntry[] {
  // A line that starts with a space continues the line before it.
  return file.replace(/\r?\n[ \t]/g, '').split('BEGIN:VEVENT').slice(1).flatMap((part) => {
    const field = (name: string) => new RegExp(`^${name}(?:;[^:\\r\\n]*)?:(.*)$`, 'm').exec(part)?.[1]?.replace(/\\([,;\\])/g, '$1').trim();
    const from = dayOf(field('DTSTART'));
    const title = field('SUMMARY');
    if (!from || !title) return [];
    const end = dayOf(field('DTEND'));
    return [{ title, about: field('DESCRIPTION') ?? '', from, to: end && end > from ? before(end) : from }];
  });
}

/** For the app: only what it needs, and never more than it can keep on a device. */
export const toSchoolDates = (file: string, today: string): SchoolDate[] => {
  const year = before(today).replace(/^\d{4}/, (y) => String(Number(y) - 1));
  return readCalendarFile(file)
    .filter((e) => e.to >= year)
    .sort((a, b) => a.from.localeCompare(b.from))
    .slice(0, 400)
    .map(({ title, from, to }) => ({ title: title.slice(0, 120), from, to }));
};

/** The address to read, or null. A family types it, but the function runs inside Google, so it must never reach a private address. */
export function publicAddress(link: unknown): string | null {
  if (typeof link !== 'string' || link.length > 1000) return null;
  let url: URL;
  try {
    url = new URL(link.trim().replace(/^webcal:/i, 'https:'));
  } catch {
    return null;
  }
  const host = url.hostname.toLowerCase();
  // A name with letters at the end is not an IP address.
  const isPublic = /\.[a-z][a-z0-9-]+$/.test(host) && !/\.(internal|local|localhost|lan|home|arpa)$/.test(host);
  return url.protocol === 'https:' && isPublic && !url.port && !url.username && !url.password ? url.href : null;
}
