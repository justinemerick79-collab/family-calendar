import type { Birthday, CalEvent, EventDraft, Remind } from '../functions/src/types';
import { addDays, eventDays, type Day } from './dates';

/** What the birthday form edits. The name and the day are those of the event form, so a person can change from one to the other. */
export interface BirthdayForm {
  name: string;
  /** Any year. On a phone, people pick the day of birth itself. */
  day: Day;
  /** As typed. */
  year: string;
  remind: Remind | null;
  colorId: string | null;
}

const FEB_29 = '02-29';
/** The birthday in one year. February 29 is February 28 in a year without it. */
const dateIn = (year: number, day: Day): Day => (day.slice(5) === FEB_29 ? addDays(`${year}-03-01`, -1) : `${year}-${day.slice(5)}`);
const yearOf = (day: Day) => Number(day.slice(0, 4));

/** The next one, or today. */
export function nextBirthday(day: Day, today: Day): Day {
  const now = dateIn(yearOf(today), day);
  return now >= today ? now : dateIn(yearOf(today) + 1, day);
}

/** The typed year, or the year of the picked day if that was the day of birth. NaN = the year is wrong. */
export function birthYear({ year, day }: BirthdayForm, today: Day, before?: Day): number | null {
  const typed = year.trim();
  if (!typed) return day !== before && yearOf(day) >= 1900 && yearOf(day) < yearOf(today) ? yearOf(day) : null;
  return /^\d{4}$/.test(typed) && Number(typed) >= 1900 && Number(typed) <= yearOf(today) ? Number(typed) : NaN;
}

export function birthdayProblem(form: BirthdayForm, today: Day, before?: Day): string | null {
  if (!form.name.trim()) return 'Type a name.';
  return Number.isNaN(birthYear(form, today, before)) ? 'This year of birth is not right.' : null;
}

/** The age on the day of the event, or null: nobody typed the year, or it is the day of birth. */
export function ageOn(birthday: Birthday | undefined, day: Day): number | null {
  const age = typeof birthday === 'number' ? yearOf(day) - birthday : 0;
  return age > 0 ? age : null;
}

const ENDING = /['’]s birthday$/i;
/** "Alex" for "Alex's birthday". Another title, typed in Google Calendar, stays whole. */
const nameOf = (title: string) => title.replace(ENDING, '');

/** The form for a birthday that is there already. `tapped` = the date that a person opened. */
export function birthdayForm(series: CalEvent, tapped: Day): BirthdayForm {
  const isLeap = typeof series.repeat === 'object' && series.repeat.on === 'last-day';
  return {
    name: nameOf(series.title), day: isLeap ? `2028-${FEB_29}` : tapped,
    year: typeof series.birthday === 'number' ? String(series.birthday) : '', remind: series.remind ?? null, colorId: series.colorId ?? null,
  };
}

/** What to save. `before` = the day that the form had at the start. `series` = the birthday that is there. */
export function birthdayDraft(form: BirthdayForm, today: Day, timeZone: string, before?: Day, series?: CalEvent): EventDraft {
  const name = form.name.trim();
  const year = birthYear(form, today, before);
  const moved = !series || form.day.slice(5) !== before?.slice(5);
  // Somebody can give it a time in Google Calendar. Here it is a full day again.
  const first = series && eventDays(series).first;
  // A series stays in the year of its first date, so that the past years stay too.
  const start = !first ? nextBirthday(form.day, today) : moved ? dateIn(yearOf(first), form.day) : first;
  return {
    title: series && nameOf(series.title) === name ? series.title : `${name}'s birthday`,
    allDay: true, start, end: addDays(start, 1), timeZone,
    location: series?.location ?? '', notes: series?.notes ?? '',
    colorId: form.colorId, remind: form.remind, birthday: year ?? 'yes',
    ...(moved && { repeat: { unit: 'yearly', every: 1, ...(form.day.slice(5) === FEB_29 && { on: 'last-day' as const }) } }),
  };
}
