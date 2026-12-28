import { expect, test } from 'vitest';
import { publicAddress, toSchoolDates } from '../functions/src/calendarFile';
import { SCHOOL_DAYS, turnFor, type Chore } from '../src/chores';
import type { Person } from '../src/lists';
import { routineRecord, routinesFor, type Routine } from '../src/routines';
import { changesOf, clearKind, hasSchool, labelOn, questions, readLines, statusOn, titleKey, unanswered, type School } from '../src/schools';

const entry = (title: string, from: string, to?: string) => ['BEGIN:VEVENT', `SUMMARY:${title}`, `DTSTART;VALUE=DATE:${from}`, ...(to ? [`DTEND;VALUE=DATE:${to}`] : []), 'DESCRIPTION:Early release is each Wednesday.', 'END:VEVENT'].join('\r\n');
const FILE = ['BEGIN:VCALENDAR', entry('No School Winter Break', '20261221', '20270102'), entry('1-hour Early Dismissal', '20261218', '20261219'), entry('Elem\\, K-8 Conferences', '20261123', '20261126'),
  entry('First Day of School', '20260902'), entry('Labor Day (no school)', '20240902', '20240903'), 'BEGIN:VEVENT\r\nSUMMARY:Board Meeting\r\nDTSTART:20270104T183000\r\nEND:VEVENT', 'END:VCALENDAR'].join('\r\n');
const dates = toSchoolDates(FILE, '2026-12-28');
const school = (more: Partial<School> = {}): School => ({ id: 's1', name: 'Test School', people: ['alex'], link: 'x', answers: {}, weekly: null, days: {}, createdAt: 1, ...more });
const person = (id: string): Person => ({ id, name: id[0]!.toUpperCase() + id.slice(1), kind: 'child', color: 1, removed: false, createdAt: 0 });

test('the file of a school gives whole days, with the last day and not the day after', () => {
  expect(dates).toEqual([
    { title: 'First Day of School', from: '2026-09-02', to: '2026-09-02' },
    { title: 'Elem, K-8 Conferences', from: '2026-11-23', to: '2026-11-25' },
    { title: '1-hour Early Dismissal', from: '2026-12-18', to: '2026-12-18' },
    { title: 'No School Winter Break', from: '2026-12-21', to: '2027-01-01' },
  ]);
});

test('only a public https address is read', () => {
  expect(publicAddress('webcal://www.example.org/dates/ics/')).toBe('https://www.example.org/dates/ics/');
  const wrong = ['http://example.org/a.ics', 'https://169.254.169.254/', 'https://metadata.google.internal/', 'https://localhost/', 'https://2130706433/', 'https://0x7f.1/', 'https://[::1]/', 'https://example.org:8080/', 'https://a:b@example.org/', 'file:///etc/passwd', 'school', 7, undefined];
  for (const link of wrong) expect(publicAddress(link), String(link)).toBeNull();
});

test('clear words need no answer, and one answer is good for each year', () => {
  expect(['No School PD Day', 'Labor Day (no school)', '1-hour Early Dismissal', 'Early Release Day', 'First Day of School'].map(clearKind)).toEqual(['off', 'off', 'early', 'early', null]);
  expect(questions(dates)).toEqual(['First Day of School', 'Elem, K-8 Conferences']);
  expect(titleKey('Juneteenth, 2027')).toBe(titleKey('Juneteenth 2028'));
  const answered = school({ answers: { [titleKey('Elem, K-8 Conferences')]: 'off', [titleKey('First Day of School')]: 'normal' } });
  expect(unanswered(answered, dates)).toEqual([]);
  expect(statusOn(answered, [{ title: 'Elem, K-8 Conferences', from: '2027-11-22', to: '2027-11-24' }], '2027-11-23')).toMatchObject({ kind: 'off' });
  expect(statusOn(school(), dates, '2026-11-23')).toBeNull();
});

test('a day by hand wins, then the link, then the weekly early day', () => {
  const s = school({ weekly: { weekday: 3, time: '14:25', from: '2026-09-09', to: '2027-06-21' } });
  expect(statusOn(s, dates, '2026-12-16')).toMatchObject({ kind: 'early', time: '14:25', weekly: true });
  expect(statusOn(s, dates, '2026-12-23')).toMatchObject({ kind: 'off', reason: 'Winter Break' });
  expect(statusOn(s, dates, '2026-09-02')).toBeNull();
  expect(statusOn(s, dates, '2027-06-23')).toBeNull();
  expect(statusOn(s, dates, '2026-12-26')).toBeNull(); // Saturday
  const snow = { ...s, days: { d1: { from: '2026-12-16', to: '2026-12-16', name: 'Snow', kind: 'off' as const, time: null } } };
  expect(statusOn(snow, dates, '2026-12-16')).toMatchObject({ kind: 'off', reason: 'Snow' });
});

test('the label names the children, unless all are off', () => {
  const other = school({ id: 's2', people: ['riley'], days: { d1: { from: '2026-12-18', to: '2026-12-21', name: 'Break', kind: 'early', time: '12:00' } }, weekly: { weekday: 3, time: '14:00', from: '2026-09-01', to: '2027-06-30' } });
  const on = (day: string, people = [person('alex'), person('riley'), person('sam')], schools = [school(), other]) => labelOn(schools, (s) => (s.id === 's1' ? dates : []), people, day);
  expect(on('2026-12-21')).toEqual({ text: 'Alex: no school · Riley: out at 12 PM', month: 'Alex: no school · Riley: out at 12 PM', full: 'Alex: no school (Winter Break) · Riley: out at 12 PM (Break)' });
  expect(on('2026-12-18')?.text).toBe('Alex: out early · Riley: out at 12 PM');
  expect(on('2026-12-16')).toMatchObject({ text: 'Riley: out at 2 PM', month: '' });
  expect(on('2026-12-21', [person('alex')])?.text).toBe('No school');
  expect(on('2026-12-21', undefined, [school({ people: ['alex', 'riley'] })])).toMatchObject({ text: 'No school', full: 'Alex, Riley: no school (Winter Break)' });
  expect(on('2026-12-15')).toBeNull();
  expect(on('2026-12-21', [{ ...person('alex'), removed: true }])).toBeNull();
});

test('dates are read as a school prints them, and lines that are not clear come back', () => {
  const { days, rest } = readLines('1/18/2027 MLK Jr. Day\n2/12-2/16/2027 President’s Day Break \n12/21/2026-1/1/2027 Winter Break\n12/21-1/1/2027 Again\n2/24 & 2/25/2027 Conferences*\n\n2/30/2027 Not real\nJune 5 Party\n3/5 No year\n4/2-3/29/2027 Backwards\n1/5 & 1/9/2027 Two days', 'early', '12:00');
  expect(days.map((d) => [d.from, d.to, d.name])).toEqual([
    ['2027-01-18', '2027-01-18', 'MLK Jr. Day'], ['2027-02-12', '2027-02-16', 'President’s Day Break'], ['2026-12-21', '2027-01-01', 'Winter Break'],
    ['2026-12-21', '2027-01-01', 'Again'], ['2027-02-24', '2027-02-25', 'Conferences'],
  ]);
  expect(rest.split('\n')).toHaveLength(5);
  expect(days[0]).toMatchObject({ kind: 'early', time: '12:00' });
  expect(readLines('1/18/2027 A', 'off', '12:00').days[0]!.time).toBeNull();
});

test('a save holds only what this parent changed, one answer and one day at a time', () => {
  const day = (name: string) => ({ from: '2027-03-05', to: '2027-03-05', name, kind: 'off' as const, time: null });
  const { id: _id, createdAt: _at, ...before } = school({ answers: { a: 'off', b: 'normal' }, days: { d1: day('Old'), d2: day('Stays') } });
  expect(changesOf(before, before)).toEqual({});
  const summer = { from: '2027-06-22', to: '2027-09-07' };
  expect(changesOf(before, { ...before, summer })).toEqual({ summer });
  const changes = changesOf(before, { ...before, answers: { a: 'off', b: 'early' }, days: { d2: day('Stays'), d3: day('New') } });
  expect(Object.keys(changes).sort()).toEqual(['answers.b', 'days.d1', 'days.d3']);
  expect(changes['days.d1']).toBeUndefined();
});

// Alex is off from December 21 to January 1, and Riley goes to another school. Sam has no school.
const winter = [school({ summer: { from: '2027-06-22', to: '2027-09-07' }, weekly: { weekday: 3, time: '14:25', from: '2026-09-09', to: '2027-12-31' } }), school({ id: 's2', people: ['riley'] })];
const at = (who: string, day: string, schools = winter) => hasSchool(schools, (s) => (s.id === 's1' ? dates : []), who, day);
const inWinter = (who: string, day: string) => at(who, day);

test('each child has the days of their own school, and a person with no school has Monday to Friday', () => {
  expect(['alex', 'riley', 'sam'].map((who) => at(who, '2026-12-22'))).toEqual([false, true, true]);
  expect(['alex', 'riley', 'sam'].map((who) => at(who, '2026-12-26'))).toEqual([false, false, false]); // Saturday
  expect(at('alex', '2026-12-18')).toBe(true); // Early
  expect(at('alex', '2026-11-23')).toBe(true); // No answer yet
  expect(at('alex', '2026-12-22', [])).toBe(true);
});

test('in the summer there is no school and no label, and after it the days count again', () => {
  // Wednesdays, and then the first day after the break.
  expect(['2027-06-16', '2027-06-23', '2027-09-01', '2027-09-08'].map((day) => at('alex', day))).toEqual([true, false, false, true]);
  expect(['2027-06-16', '2027-06-23', '2027-09-08'].map((day) => statusOn(winter[0]!, dates, day)?.kind)).toEqual(['early', undefined, 'early']);
  expect(at('alex', '2028-06-28')).toBe(true);
});

const routine: Routine = { id: 'r', people: ['alex', 'riley'], part: 'morning', days: SCHOOL_DAYS, steps: [{ id: 'a', text: 'a', picture: '' }], stars: 1, createdAt: 1 };

test('a routine for school days shows only for a child who has school', () => {
  const on = (who: string, more: Partial<Routine> = {}, checked: Record<string, true> = {}) => {
    const record = { ...routineRecord(routine, who, '2026-12-22'), checked };
    return routinesFor([{ ...routine, ...more }], who, '2026-12-22', new Map([[record.id, record]]), inWinter).length;
  };
  expect([on('alex'), on('riley')]).toEqual([0, 1]);
  // Only Monday to Friday together follow the school.
  expect([on('alex', { days: [2, 4] }), on('alex', { days: [0, 1, 2, 3, 4, 5, 6] })]).toEqual([1, 1]);
  // It started before the parent added the day.
  expect(on('alex', {}, { a: true })).toBe(1);
});

test('a chore for school days is never overdue for a day with no school', () => {
  const chore: Chore = { id: 'c', text: 'x', people: ['alex'], when: 'days', date: null, days: SCHOOL_DAYS, part: 'any', stars: 1, from: '2026-01-01', finishedBy: {}, createdAt: 0 };
  const on = (day: string, log = new Map()) => turnFor(chore, 'alex', day, log, inWinter);
  // Friday, December 18, was missed. A week later nothing is left of it.
  expect(on('2026-12-21')).toMatchObject({ due: '2026-12-18', late: true });
  expect(on('2026-12-28')).toBeNull();
  expect(on('2027-01-04')).toMatchObject({ due: '2027-01-04', late: false });
  // Done on Monday, before the parent added the day: Friday does not come back.
  const done = { id: 'c_alex_2026-12-21', choreId: 'c', person: 'alex', by: ['alex'], due: '2026-12-21', doneOn: '2026-12-21', state: 'done' as const, text: 'x', at: 0 };
  expect(on('2026-12-21', new Map([[done.id, done]]))).toMatchObject({ due: '2026-12-21', done: true });
});
