import { expect, test } from 'vitest';
import { draftProblem, fromGoogle, toGoogle } from '../functions/src/google';
import type { CalEvent } from '../functions/src/types';
import { ageOn, birthdayDraft, birthdayForm, birthdayProblem, birthYear, nextBirthday, type BirthdayForm } from '../src/birthdays';
import { canCount, comingUp, daysText, type Plan } from '../src/coming';
import { newForm, toDraft } from '../src/dates';
import { datesOf, fitTo, repeatText } from '../src/repeat';

const ZONE = 'America/Los_Angeles';
const today = '2026-12-28';
const form = (day: string, more: Partial<BirthdayForm> = {}): BirthdayForm => ({ name: 'Alex', day, year: '', remind: 14, colorId: null, ...more });
const event = (id: string, start: string, more: Partial<CalEvent> = {}): CalEvent => ({ id, title: id, allDay: true, start, end: start.replace(/\d\d$/, (d) => String(Number(d) + 1).padStart(2, '0')), location: '', notes: '', repeat: 'none', remind: 14, ...more });
const titles = (events: CalEvent[], day = today, plans: Plan[] = []) => comingUp(events, plans, day).map((c) => `${c.event.title} ${c.days}`);
/** As the function does it: to Google, and back. */
const stored = (draft: ReturnType<typeof birthdayDraft>): CalEvent => {
  expect(draftProblem(draft)).toBeNull();
  return fromGoogle({ id: 'abcde', ...toGoogle(draft, true) } as Parameters<typeof fromGoogle>[0]);
};

test('a birthday is an all-day event each year, from its next date', () => {
  const draft = birthdayDraft(form('2027-01-05'), today, ZONE);
  expect(draft).toMatchObject({ title: "Alex's birthday", allDay: true, start: '2027-01-05', end: '2027-01-06', birthday: 'yes', remind: 14 });
  expect(toGoogle(draft, true)).toMatchObject({ recurrence: ['RRULE:FREQ=YEARLY'], extendedProperties: { shared: { remind: '14', birthday: 'yes' } } });
  expect([nextBirthday('2026-12-28', today), nextBirthday('2026-12-27', today)]).toEqual(['2026-12-28', '2027-12-27']);
  expect(stored(draft)).toMatchObject({ remind: 14, birthday: 'yes', repeat: { unit: 'yearly', every: 1 } });
});

test('the year of birth is typed, or comes from the picked day of birth', () => {
  expect(birthYear(form('2019-01-05'), today)).toBe(2019);
  expect(birthYear(form('2026-03-05'), today)).toBeNull();
  expect(birthYear(form('2027-01-05', { year: '2018' }), today)).toBe(2018);
  // The date of an earlier year that a person opened to edit is not a day of birth.
  expect(birthYear(form('2025-01-05'), today, '2025-01-05')).toBeNull();
  for (const year of ['2027', '1899', '19', 'x']) expect(birthdayProblem(form('2027-01-05', { year }), today)).toMatch(/year of birth/);
  expect(birthdayProblem(form('2027-01-05', { name: ' ' }), today)).toBe('Type a name.');
  expect([ageOn(2019, '2027-01-05'), ageOn('yes', '2027-01-05'), ageOn(2027, '2027-01-05')]).toEqual([8, null, null]);
});

test('a birthday on February 29 is on February 28 in other years', () => {
  const draft = birthdayDraft(form('2016-02-29'), today, ZONE);
  expect(draft).toMatchObject({ start: '2027-02-28', birthday: 2016 });
  expect(toGoogle(draft, true)).toMatchObject({ recurrence: ['RRULE:FREQ=YEARLY;BYMONTH=2;BYMONTHDAY=-1'] });
  const series = stored(draft);
  expect(datesOf(series.repeat, series.start, '2029-12-31')).toEqual(['2027-02-28', '2028-02-29', '2029-02-28']);
  expect(repeatText(series.repeat as never, series.start)).toBe('Every year on the last day of February');
  // It stays on February 29 after an edit, and a new day makes it a plain one.
  const start = birthdayForm(series, '2027-02-28');
  expect(birthdayDraft({ ...start, name: 'Al' }, today, ZONE, start.day, series)).not.toHaveProperty('repeat');
  expect(birthdayDraft({ ...start, day: '2027-03-31' }, today, ZONE, start.day, series)).toMatchObject({ start: '2027-03-31', repeat: { unit: 'yearly', every: 1 } });
  expect(fitTo(series.repeat, '2027-03-31').repeat).toEqual({ unit: 'yearly', every: 1 });
  // Google's word for each February 28 is another pattern.
  const other = (rule: string) => fromGoogle({ id: 'abcde', start: { date: '2027-03-31' }, end: { date: '2027-04-01' }, recurrence: [`RRULE:${rule}`] }).repeat;
  expect(other('FREQ=YEARLY;BYMONTH=3;BYMONTHDAY=-1')).toBe('custom');
  expect(draftProblem({ ...draft, start: '2027-03-31', end: '2027-04-01' })).toMatch(/repeat/);
});

test('an edit keeps the first year, and what was typed in Google Calendar', () => {
  const series: CalEvent = { ...event('b', '2025-01-05'), title: "Alex's birthday", notes: 'Call first', location: 'Home', birthday: 2019, repeat: { unit: 'yearly', every: 1 } };
  const start = birthdayForm(series, '2027-01-05');
  expect(start).toMatchObject({ name: 'Alex', day: '2027-01-05', year: '2019' });
  const same = birthdayDraft({ ...start, remind: null }, today, ZONE, start.day, series);
  expect(same).toMatchObject({ start: '2025-01-05', notes: 'Call first', location: 'Home', birthday: 2019, remind: null });
  expect(same).not.toHaveProperty('repeat');
  expect(same).not.toHaveProperty('people');
  expect(birthdayDraft({ ...start, day: '2027-01-07' }, today, ZONE, start.day, series)).toMatchObject({ start: '2025-01-07', repeat: { unit: 'yearly' } });
  const party = { ...series, title: 'Party for Alex' };
  expect(birthdayDraft(birthdayForm(party, '2027-01-05'), today, ZONE, '2027-01-05', party).title).toBe('Party for Alex');
  // A time from Google Calendar goes away again.
  const timed = { ...series, allDay: false, start: '2025-01-06T01:00:00.000Z', end: '2025-01-06T02:00:00.000Z' };
  expect(birthdayDraft(start, today, ZONE, start.day, timed)).toMatchObject({ allDay: true, start: '2025-01-05', end: '2025-01-06' });
});

test('the reminder travels in a hidden field, and is never lost by accident', () => {
  const draft = toDraft({ ...newForm(today, new Date(2026, 11, 28, 9)), title: 'x' }, ZONE);
  expect(toGoogle(draft, true)).not.toHaveProperty('extendedProperties');
  expect(toGoogle({ ...draft, people: undefined, remind: null }, false).extendedProperties).toEqual({ shared: { remind: '' } });
  // An older copy of the app sends none, so the birthday and its reminder stay.
  expect(toGoogle(draft, false).extendedProperties).toEqual({ shared: { people: '' } });
  const read = (shared: Record<string, string>) => fromGoogle({ id: 'abcde', start: { date: today }, end: { date: today }, extendedProperties: { shared } });
  expect(read({ remind: 'all', birthday: '1980' })).toMatchObject({ remind: 'all', birthday: 1980 });
  expect(read({ remind: '', birthday: '' })).not.toHaveProperty('remind');
  expect(read({ remind: '5' })).not.toHaveProperty('remind');
  expect(draftProblem({ ...draft, remind: 5 as never })).toMatch(/reminder/);
  expect(draftProblem({ ...draft, birthday: 20 })).toMatch(/year of birth/);
});

test('a line shows from the chosen day until the day before', () => {
  const party = event('Party', '2027-01-12');
  expect([titles([party]), titles([party], '2026-12-29'), titles([party], '2027-01-11'), titles([party], '2027-01-12')]).toEqual([[], ['Party 14'], ['Party 1'], []]);
  expect(titles([event('Trip', '2027-07-16', { remind: 'all' }), event('Plain', '2026-12-30', { remind: undefined })])).toEqual(['Trip 200']);
  expect([daysText(1), daysText(6)]).toEqual(['Tomorrow', 'in 6 days']);
  // A clock change does not move the number.
  expect(titles([event('Spring', '2027-03-15')], '2027-03-13')).toEqual(['Spring 2']);
  expect([canCount('none'), canCount({ unit: 'yearly', every: 1 }), canCount({ unit: 'weekly', every: 1, days: [1] }), canCount('custom')]).toEqual([true, true, false, false]);
});

test('a series has one line for its next date, and none while it is on', () => {
  const each = (start: string) => event(`t_${start}`, start, { title: 'Trip', seriesId: 't', remind: 'all' });
  expect(titles([each('2028-01-05'), each('2027-01-05'), event('Near', '2026-12-30')])).toEqual(['Near 2', 'Trip 8']);
  expect(titles([{ ...each('2026-12-27'), end: '2026-12-31' }, each('2027-12-27')])).toEqual([]);
});

test('"All set" is for one date', () => {
  const each = (start: string) => event(`b_${start}`, start, { title: 'B', seriesId: 'b' });
  const plans: Plan[] = [{ id: 'b', doneFor: '2027-01-05' }];
  const events = [each('2027-01-05'), each('2028-01-05')];
  expect(titles(events, today, plans)).toEqual([]);
  expect(titles(events, '2027-12-28', plans)).toEqual(['B 8']);
  expect(titles(events, today, [{ id: 'b', doneFor: null }])).toEqual(['B 8']);
});
