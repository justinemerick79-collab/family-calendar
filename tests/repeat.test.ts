import { expect, test } from 'vitest';
import { draftProblem, fromGoogle, toGoogle, type GoogleEvent } from '../functions/src/google';
import type { Repeat, RepeatRule } from '../functions/src/types';
import { formFromEvent, formProblem, moveStart, newForm, toDraft, toSeriesForm, type EventForm } from '../src/dates';
import { datesOf, fitTo, isSameRepeat, placesOf, repeatText } from '../src/repeat';

const ZONE = 'America/Los_Angeles';
const now = new Date(2026, 11, 1, 9);
const form = (day: string, repeat: Repeat, more: Partial<EventForm> = {}): EventForm => ({ ...newForm(day, now), title: 'x', repeat, startTime: '17:00', endTime: '18:00', ...more });
const written = (f: EventForm) => {
  const draft = toDraft(f, ZONE);
  expect(draftProblem(draft)).toBeNull();
  return (toGoogle(draft, true) as { recurrence?: string[] }).recurrence?.[0]?.replace('RRULE:', '');
};
const google = (recurrence: string[], start: GoogleEvent['start'] = { dateTime: '2026-12-22T17:00:00-08:00', timeZone: ZONE }): GoogleEvent => ({ id: 'abcde', start, end: start, recurrence });
const read = (rule: string, start?: GoogleEvent['start']) => fromGoogle(google([`RRULE:FREQ=${rule}`], start)).repeat;
const every2: RepeatRule = { unit: 'weekly', every: 2, days: [2] };

// 2026-12-22 is the fourth Tuesday of its month.
test('each pattern of the form is written for Google, and read again as the same', () => {
  const cases: [string, RepeatRule, string][] = [
    ['2026-12-22', every2, 'FREQ=WEEKLY;INTERVAL=2'],
    ['2026-12-22', { unit: 'daily', every: 1 }, 'FREQ=DAILY'],
    ['2026-12-22', { unit: 'weekly', every: 1, days: [2, 4] }, 'FREQ=WEEKLY;BYDAY=TU,TH'],
    ['2026-12-22', { unit: 'weekly', every: 2, days: [0, 2], count: 6 }, 'FREQ=WEEKLY;INTERVAL=2;WKST=SU;BYDAY=SU,TU;COUNT=6'],
    ['2026-12-22', { unit: 'monthly', every: 1 }, 'FREQ=MONTHLY'],
    ['2026-12-22', { unit: 'monthly', every: 3, on: 'weekday' }, 'FREQ=MONTHLY;INTERVAL=3;BYDAY=4TU'],
    ['2026-12-29', { unit: 'monthly', every: 1, on: 'last-weekday' }, 'FREQ=MONTHLY;BYDAY=-1TU'],
    ['2027-01-31', { unit: 'monthly', every: 1, on: 'last-day' }, 'FREQ=MONTHLY;BYMONTHDAY=-1'],
    ['2026-12-22', { unit: 'yearly', every: 1, until: '2030-12-22' }, 'FREQ=YEARLY;UNTIL=20301223T075959Z'],
    // In June the clock is one hour ahead of December.
    ['2026-12-22', { ...every2, until: '2027-06-10' }, 'FREQ=WEEKLY;INTERVAL=2;UNTIL=20270611T065959Z'],
  ];
  for (const [day, rule, text] of cases) {
    expect(written(form(day, rule))).toBe(text);
    const back = read(text.slice(5), { dateTime: new Date(`${day}T17:00:00`).toISOString(), timeZone: ZONE });
    expect(isSameRepeat(back, rule), text).toBe(true);
  }
  const allDay = form('2026-12-22', { ...every2, until: '2027-06-10' }, { allDay: true });
  expect(written(allDay)).toBe('FREQ=WEEKLY;INTERVAL=2;UNTIL=20270610');
  expect(read('WEEKLY;INTERVAL=2;UNTIL=20270610', { date: '2026-12-22' })).toEqual({ ...every2, until: '2027-06-10' });
});

test('a pattern that the form cannot show stays locked and is never sent', () => {
  const locked = [
    'MONTHLY;BYDAY=TU;BYSETPOS=2', 'MONTHLY;BYDAY=1TU', 'MONTHLY;BYDAY=2TU,4TU', 'MONTHLY;BYMONTHDAY=1,15', 'WEEKLY;BYDAY=MO', 'DAILY;BYDAY=TU', 'HOURLY',
    'DAILY;COUNT=365', 'YEARLY;BYMONTH=12;BYDAY=4TU', 'WEEKLY;INTERVAL=2;BYDAY=SU,TU', 'WEEKLY;INTERVAL=0', 'DAILY;UNTIL=soon', 'WEEKLY;BYDAY=TU,XX', 'MONTHLY;BYDAY=-1TU',
  ];
  for (const rule of locked) expect(read(rule), rule).toBe('custom');
  expect(fromGoogle(google(['RRULE:FREQ=DAILY', 'EXDATE:20261225'])).repeat).toBe('custom');
  expect(fromGoogle({ ...google([]), recurrence: undefined }).repeat).toBe('none');
  expect(written(form('2026-12-22', 'custom'))).toBeUndefined();
});

test('patterns from Google that say the same in other words are read', () => {
  expect(read('WEEKLY;WKST=SU;INTERVAL=1;BYDAY=TU')).toEqual({ unit: 'weekly', every: 1, days: [2] });
  expect(read('MONTHLY;BYMONTHDAY=22')).toEqual({ unit: 'monthly', every: 1 });
  // An end before the hour of the event means that the event of that day is not there.
  expect(read('DAILY;UNTIL=20270110T200000Z')).toMatchObject({ until: '2027-01-09' });
  expect(read('DAILY;UNTIL=20270111T010000Z')).toMatchObject({ until: '2027-01-10' });
});

test('an old page can still send one word, and a wrong rule is refused', () => {
  const draft = toDraft(form('2026-12-22', 'none'), ZONE);
  for (const word of ['daily', 'weekly', 'monthly', 'yearly'] as const) {
    expect(draftProblem({ ...draft, repeat: word })).toBeNull();
    expect(toGoogle({ ...draft, repeat: word }, true)).toMatchObject({ recurrence: [`RRULE:FREQ=${word.toUpperCase()}`] });
  }
  const wrong = [
    null, 'hourly', {}, { unit: 'weekly', every: 1 }, { unit: 'weekly', every: 1, days: [] }, { unit: 'weekly', every: 1, days: [4] }, { unit: 'weekly', every: 1, days: [2, 2] },
    { unit: 'weekly', every: 1, days: [2, 'TH'] }, { unit: 'daily', every: 0 }, { unit: 'daily', every: 1.5 }, { unit: 'daily', every: 100 }, { unit: 'daily', every: 1, count: 0 },
    { unit: 'daily', every: 1, count: 2, until: '2027-01-01' }, { unit: 'daily', every: 1, until: '2027-01-01;COUNT=2' }, { unit: 'daily', every: 1, until: '2026-12-21' },
    { unit: 'daily', every: 1, on: 'weekday' }, { unit: 'monthly', every: 1, on: 'last-day' }, { unit: 'monthly', every: 1, on: 'x' },
  ];
  for (const repeat of wrong) expect(draftProblem({ ...draft, repeat: repeat as never }), JSON.stringify(repeat)).not.toBeNull();
  expect(draftProblem({ ...draft, timeZone: 'Mars/Base' })).not.toBeNull();
});

test('the dates of a pattern', () => {
  expect(datesOf(every2, '2026-12-22', '2027-01-31')).toEqual(['2026-12-22', '2027-01-05', '2027-01-19']);
  expect(datesOf({ unit: 'weekly', every: 1, days: [2, 4] }, '2026-12-22', '2027-01-01')).toEqual(['2026-12-22', '2026-12-24', '2026-12-29', '2026-12-31']);
  expect(datesOf({ unit: 'monthly', every: 1, on: 'weekday' }, '2027-01-14', '2027-04-01')).toEqual(['2027-01-14', '2027-02-11', '2027-03-11']);
  expect(datesOf({ unit: 'monthly', every: 1, on: 'last-day' }, '2027-01-31', '2027-04-30')).toEqual(['2027-01-31', '2027-02-28', '2027-03-31', '2027-04-30']);
  expect(datesOf({ unit: 'monthly', every: 1 }, '2027-01-31', '2027-05-01')).toEqual(['2027-01-31', '2027-03-31']);
  expect(datesOf({ unit: 'daily', every: 3, count: 3 }, '2026-12-22', '2027-12-31')).toEqual(['2026-12-22', '2026-12-25', '2026-12-28']);
  expect(datesOf({ unit: 'daily', every: 1, until: '2026-12-23' }, '2026-12-22', '2027-12-31')).toHaveLength(2);
});

test('the first date is always in the pattern', () => {
  const both: RepeatRule = { unit: 'weekly', every: 1, days: [2, 4] };
  expect(moveStart(form('2026-12-22', both), '2026-12-23', '17:00')).toMatchObject({ startDay: '2026-12-24', endDay: '2026-12-24' });
  expect(moveStart(form('2026-12-22', every2), '2026-12-23', '17:00')).toMatchObject({ startDay: '2026-12-23', repeat: { days: [3] } });
  // Only another hour: nothing else moves.
  expect(moveStart(form('2026-12-22', { ...every2, days: [4] }), '2026-12-22', '19:00')).toMatchObject({ startDay: '2026-12-22', repeat: { days: [4] } });
  expect(fitTo({ unit: 'monthly', every: 1, on: 'weekday' }, '2027-01-29').repeat).toMatchObject({ on: 'last-weekday' });
  expect(fitTo({ unit: 'monthly', every: 1, on: 'last-weekday' }, '2027-01-14').repeat).toMatchObject({ on: 'weekday' });
  expect(fitTo({ unit: 'monthly', every: 1, on: 'last-day' }, '2027-01-14').repeat).toEqual({ unit: 'monthly', every: 1 });
  expect(placesOf('2027-01-14').map(([, name]) => name)).toEqual(['day 14', 'second Thursday']);
  expect(placesOf('2027-02-28').map(([, name]) => name)).toEqual(['day 28', 'fourth Sunday', 'last Sunday', 'last day']);
  expect(formProblem(form('2026-12-22', { ...every2, until: '2026-12-21' }))).toMatch(/after the first date/);
});

test('a series changes from its first date, not from the one that a person tapped', () => {
  const series = fromGoogle({ ...google(['RRULE:FREQ=WEEKLY;BYDAY=TU,TH']), end: { dateTime: '2026-12-22T18:00:00-08:00' } });
  const tapped = { ...series, id: 'abcde_1', seriesId: 'abcde', start: '2027-01-07T17:00:00-08:00', end: '2027-01-07T18:00:00-08:00' };
  const edit = (repeat: Repeat) => toSeriesForm({ ...formFromEvent(tapped), repeat }, tapped, series);
  expect(edit(series.repeat).startDay).toBe('2026-12-22');
  // Without Tuesdays the first date is the Thursday of the same week.
  expect(edit({ unit: 'weekly', every: 1, days: [4] })).toMatchObject({ startDay: '2026-12-24', endDay: '2026-12-24' });
  expect(edit({ unit: 'monthly', every: 1, on: 'weekday' }).startDay).toBe('2026-12-22');
});

test('the pattern in words', () => {
  const text = (rule: RepeatRule, day = '2027-01-14') => repeatText(rule, day);
  expect(text({ unit: 'weekly', every: 2, days: [2, 4], until: '2027-06-10' })).toBe('Every 2 weeks on Tuesday and Thursday, until June 10, 2027');
  expect(text({ unit: 'monthly', every: 1, on: 'weekday', count: 6 })).toBe('Every month on the second Thursday, 6 times');
  expect(text({ unit: 'monthly', every: 1 })).toBe('Every month on day 14');
  expect(text({ unit: 'yearly', every: 1 })).toBe('Every year on January 14');
  expect(text({ unit: 'daily', every: 3, count: 1 })).toBe('Every 3 days, 1 time');
});
