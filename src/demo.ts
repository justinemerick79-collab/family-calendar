import type { CalEvent, EventDraft, Holiday, LinkedAnswer, LinkedEvent, Place, ReadRecipe, SchoolDate } from '../functions/src/types';
import type { Backend } from './backend';
import { DEFAULT_CATEGORIES } from './categories';
import { choreWeek, EVERY_DAY, SCHOOL_DAYS, type ChoreRecord } from './chores';
import { toDinner, type Dinner, type MealKind } from './dinners';
import type { ListName, Lists } from './lists';
import type { Town } from './forecast';
import { readNight, type Night } from './night';
import type { StarSettings } from './stars';
import { routineRecord } from './routines';
import { addDays, formFromEvent, moveStart, startOfWeek, toDate, toDay, toDraft, type Day, timeZone } from './dates';
import { datesOf, weekday } from './repeat';

/** Made-up events in memory, for checking screens without signing in: `npm run dev`, then open /?demo. */
const store = new Map<string, CalEvent>();
const removed = new Set<string>();
const iso = (day: Day, time: string) => toDate(day, time).toISOString();

function put(id: string, title: string, day: Day, from: string | null, to: string, more: Partial<CalEvent> = {}) {
  store.set(id, {
    id, title, allDay: !from, start: from ? iso(day, from) : day, end: from ? iso(day, to) : to,
    location: '', notes: '', repeat: 'none', ...more,
  });
}

const today = toDay(new Date());
const week = startOfWeek(today);
put('practice', 'Soccer practice', addDays(week, -26), '16:30', '18:00', { colorId: '9', repeat: { unit: 'weekly', every: 1, days: [weekday(addDays(week, -26))] }, location: 'Field 3', people: ['alex'] });
put('trash', 'Trash and recycling out', addDays(week, -24), '19:00', '19:15', { colorId: '10', repeat: 'custom' });
put('dentist', 'Dentist', today, '09:30', '10:15', { colorId: '11', location: '120 Main St', notes: 'Bring the insurance card.', people: ['alex', 'sam'] });
put('lunch', 'Lunch with Sam', today, '12:00', '13:00', { colorId: '3' });
put('report', 'Quarterly report due to the whole team', today, '15:00', '15:30', { colorId: '6' });
put('call', 'Call the plumber', today, '16:00', '16:15');
put('movie', 'Movie night', today, '19:30', '21:30', { colorId: '3' });
put('pickup', 'Pick up cake', today, '17:30', '18:00', { colorId: '10' });
put('trip', 'Grandma visits', addDays(week, 4), null, addDays(week, 8), { colorId: '3' });

function occurrences(event: CalEvent, from: number, to: number): CalEvent[] {
  if (event.repeat === 'none') return [event];
  const form = formFromEvent(event);
  return datesOf(event.repeat, form.startDay, toDay(new Date(to))).flatMap((day, n) => {
    const { start, end } = toDraft(moveStart({ ...form, repeat: 'none' }, day, form.startTime), 'UTC');
    if (toDate(day).getTime() < from - 40 * 86_400_000) return [];
    return { ...event, id: `${event.id}_${n}`, seriesId: event.id, start, end, repeat: 'none' as const };
  });
}

const toEvent = (id: string, draft: EventDraft, old?: CalEvent): CalEvent => {
  const { colorId, repeat, people = old?.people ?? [], remind = old?.remind, birthday = old?.birthday, list = old?.list, ...rest } = draft;
  if (typeof repeat === 'string' && repeat !== 'none') throw new Error('Only an old page sends a word.');
  return { id, ...rest, people, ...(remind && { remind }), ...(birthday && { birthday }), ...(list && { list }), ...(old?.seriesId && { seriesId: old.seriesId }), ...(colorId && { colorId }), repeat: repeat ?? old?.repeat ?? 'none' };
};
const asked = (option: string) => new URLSearchParams(location.search).has(option);
const wait = () => new Promise((resolve) => setTimeout(resolve, 150));
const failIfAsked = () => {
  if (asked('fail')) throw new Error('Google Calendar did not answer. Try again.');
};
let categories = DEFAULT_CATEGORIES;
let notify: ((c: typeof categories) => void) | undefined;

// On from 8:00 to 8:45, which is the first hour of the tests.
if (asked('choretime')) put('choretime', 'Chore time', addDays(today, -7), '08:00', '08:45', { list: 'chores', repeat: { unit: 'daily', every: 1 } });
// For the week report: chore times on Monday, Wednesday and Saturday of last week, and on Monday and Saturday of this week.
if (asked('report')) [-7, -5, -2, 0, 5].forEach((n) => put(`chores${n}`, 'Chore time', addDays(choreWeek(today), n), '17:00', '17:45', { list: 'chores' }));
if (asked('coming')) {
  const yearly = { repeat: { unit: 'yearly', every: 1 }, colorId: '3', birthday: 'yes', remind: 14 } as const;
  put('riley', "Riley's birthday", addDays(today, 8), null, addDays(today, 9), { ...yearly, birthday: 2019 });
  put('grandpa', "Grandpa's birthday", addDays(today, 1), null, addDays(today, 2), yearly);
  put('beach', 'Beach trip', addDays(today, 200), null, addDays(today, 205), { colorId: '10', remind: 'all' });
  if (asked('many')) for (let i = 0; i < 3; i++) put(`more${i}`, `${'A very long name of somebody '.repeat(4)}${i}'s birthday`, addDays(today, 9 + i), null, addDays(today, 10 + i), yearly);
}

const line = (text: string, amount: string | null, name: string, group: string | null = null) => ({ group, line: text, amount, name });
/** What the made-up reader finds on every page. One line is wrong on purpose, as the function would mark it. */
let asks = 0;
const READ: ReadRecipe = {
  servings: '4 servings',
  link: '',
  ingredients: [
    line('6 bone-in chicken thighs', '6', 'chicken thighs'),
    { ...line('3 cups long-grain rice', '3 cups', 'long-grain rice'), check: true },
    line('2 tablespoons olive oil', '2 tablespoons', 'olive oil'),
    line('1 lemon, cut into wedges', '1', 'lemon'),
  ],
  steps: [
    { text: 'Heat the oven to 425°F.', minutes: null },
    { text: 'Rub 6 chicken thighs with 2 tablespoons olive oil. Roast 35 minutes, until the thickest part is 165°F.', minutes: 35 },
    { text: 'Serve on the rice with lemon wedges.', minutes: null },
  ],
};

const steps = (...texts: string[]) => texts.map((text, i) => ({ id: `s${i + 1}`, text, picture: '' }));
const hasSchools = asked('school');
const lists: { [N in ListName]: Lists[N][] } = {
  // Rewards to save for: see &rewards.
  rewards: asked('rewards') ? [['ice', 'Ice cream', 10], ['movie', 'Movie night', 200], ['park', 'A day at the water park with the whole family', 500]].map(([id, text, price], i) => ({ id: id as string, text: text as string, stars: price as number, createdAt: i, removed: false })) : [],
  starBook: [0, 7].flatMap((days) => ['alex', ...(asked('kids') ? ['kim', 'lee'] : [])].map((person) => {
    const week = addDays(choreWeek(today), days - 21);
    return { id: `week_${person}_${week}`, kind: 'week' as const, person, week, stars: 70 };
  })),
  grocery: [
    ...['Milk', 'Eggs', 'Bananas', 'Sandwich bread'].map((text, i) => ({ id: `g${i}`, text, done: i === 1, createdAt: i })),
    ...(asked('manylists') ? Array.from({ length: 60 }, (_, i) => ({ id: `m${i}`, text: i === 7 ? 'Extra-long-item-name-'.repeat(9) : `Item ${i + 1}`, done: i % 6 === 5, createdAt: 10 + i, list: i < 30 ? null : `l${i % 5}` })) : []),
  ],
  plans: [],
  groceryLists: asked('manylists') ? ['Costco', 'Party', 'Hardware store', 'Farmers market', 'A very long name of a list '.repeat(7).trim()].map((name, i) => ({ id: `l${i}`, name, ends: addDays(today, i === 1 ? -1 : 7 - i), createdAt: i, seenAt: 0, run: null })) : [],
  groceryArchive: asked('manylists') ? Array.from({ length: 100 }, (_, i) => ({
    id: `a${i}`, name: i === 1 ? 'A very long name of a list '.repeat(7).trim() : `Market ${i + 1}`, day: addDays(today, -7 * i), endedAt: toDate(addDays(today, -4 * i), '17:10').getTime(), hadRun: i !== 2,
    items: ['Apples', 'Rice', 'Oat milk', 'Paper towels'].map((text, n) => ({ text, bought: n < 3 && i !== 2 })),
  })) : [],
  chores: [
    { id: 'c1', text: 'Feed the cat', people: ['alex'], when: 'days', days: EVERY_DAY, part: 'morning', from: week, createdAt: 1 },
    // Made before chores had people and days.
    { id: 'c2', text: 'Water the plants', who: '', repeat: 'weekly', doneOn: null, createdAt: 2 },
    { id: 'c3', text: 'Fix the gate latch', people: ['sam'], when: 'once', date: null, createdAt: 3 },
    { id: 'c4', text: 'Set the table', people: ['alex', 'sam'], when: 'days', days: EVERY_DAY, part: 'evening', from: week, createdAt: 4 },
    { id: 'c5', text: 'Return the library books', people: ['alex'], when: 'once', date: addDays(today, -1), stars: 2, createdAt: 5 },
    // Only on a day with a chore time: see &choretime.
    { id: 'c6', text: 'Empty the dishwasher', people: ['alex'], when: 'time', days: [], part: 'any', from: addDays(week, -14), createdAt: 6 },
    { id: 'c7', text: 'Tidy your room', people: ['alex'], when: 'time', days: [], part: 'any', stars: 2, from: addDays(week, -14), createdAt: 7 },
    { id: 'c8', text: 'Vacuum the living room', people: ['sam'], when: 'time', days: [], part: 'any', from: addDays(week, -14), createdAt: 8 },
  ],
  routines: [
    { id: 'r1', ...(hasSchools ? { people: ['alex', 'sam'], days: SCHOOL_DAYS } : { people: ['alex'], days: EVERY_DAY }), part: 'morning', stars: 1, createdAt: 1, steps: steps('Make the bed', 'Get dressed', 'Eat breakfast', 'Brush teeth', 'Pack the backpack') },
    { id: 'r2', people: ['alex'], part: 'evening', days: hasSchools ? SCHOOL_DAYS : EVERY_DAY, stars: 1, createdAt: 2, steps: steps('Take a bath', 'Put on pajamas', 'Brush teeth', 'Read together') },
  ],
  goals: [{ id: `alex_${choreWeek(today)}`, personId: 'alex', from: choreWeek(today), stars: 5, reward: 'Pick the movie', paused: false }],
  people: [
    { id: 'sam', name: 'Sam', kind: 'adult', color: 5, removed: false, createdAt: 1 },
    { id: 'alex', name: 'Alex', kind: 'child', color: 3, removed: false, createdAt: 2 },
    // More children, for the stars: see &kids.
    ...(asked('kids') ? [{ id: 'kim', name: 'Kim', kind: 'child' as const, color: 1, removed: false, createdAt: 3 }, { id: 'lee', name: 'Lee', kind: 'child' as const, color: 7, removed: false, createdAt: 4 }] : []),
    // Five children, for the width of the medals: see &five (with &kids).
    ...(asked('five') ? [{ id: 'mia', name: 'Mia', kind: 'child' as const, color: 3, removed: false, createdAt: 5 }, { id: 'noa', name: 'Noa', kind: 'child' as const, color: 5, removed: false, createdAt: 6 }] : []),
  ],
  schools: hasSchools ? [
    { id: 'sch1', name: 'Hill School', people: ['alex'], link: 'https://example.com/dates.ics', answers: {}, weekly: { weekday: 3, time: '14:25', from: addDays(today, -90), to: addDays(today, 150) }, days: {}, createdAt: 1 },
  ] : [],
  calendars: asked('linked') ? [
    { id: 'hockey', name: 'Hockey', people: ['sam'], colorId: '7', link: 'https://example.com/hockey.ics', shown: true, byTime: false, createdAt: 1 },
    { id: 'soccer', name: 'Soccer', people: ['alex', 'sam'], colorId: '10', link: 'https://example.com/soccer.ics', shown: true, byTime: false, createdAt: 2 },
  ] : [],
  notGoing: [],
  meals: [
    { id: 'm1', name: 'Tacos', link: 'https://example.com/tacos', removed: false, createdAt: 1 },
    // No link and no recipe: a name from before the recipe bank, which the bank does not show.
    { id: 'm2', name: 'Pizza', link: '', removed: false, createdAt: 2 },
    { id: 'm3', name: 'Chicken and rice', link: 'https://example.com/chicken-and-rice', removed: false, createdAt: 3 },
    // `&recipes` = a bank that is large enough for the search, in groups.
    ...(asked('recipes') ? ([['Waffles', 'breakfast'], ['Egg muffins', 'breakfast'], ['Beef stew', 'mains'], ['Lasagna', 'mains'], ['Salmon and peas', 'mains'], ['Roast potatoes', 'sides'], ['Green beans', 'sides'], ['Tomato soup', 'soups'], ['Caesar salad', 'soups'], ['Banana bread', 'baking'], ['Fruit smoothie', 'snacks']] as const)
      .map(([name, group], n) => ({ id: `b${n}`, name, group, link: `https://example.com/${n}`, removed: false, createdAt: 10 + n })) : []),
  ],
  recipes: [{
    id: 'm1', servings: '4 servings', link: 'https://example.com/tacos', checkedAt: 1,
    ingredients: [
      line('1 pound ground beef', '1 pound', 'ground beef'),
      line('1 small onion, finely chopped', '1 small', 'onion'),
      line('2 garlic cloves, minced', '2', 'garlic cloves'),
      line('1 tablespoon chili powder', '1 tablespoon', 'chili powder'),
      line('½ cup tomato sauce', '½ cup', 'tomato sauce'),
      line('12 corn tortillas', '12', 'corn tortillas', 'To serve'),
      line('1 cup shredded cheese', '1 cup', 'shredded cheese', 'To serve'),
      line('2 cups shredded lettuce', '2 cups', 'shredded lettuce', 'To serve'),
    ],
    steps: [
      { text: 'Heat a large skillet over medium-high heat.', minutes: null },
      { text: 'Add 1 pound ground beef and the chopped onion. Cook 8 minutes, breaking up the meat, until no pink is left.', minutes: 8 },
      { text: 'Stir in 2 minced garlic cloves and 1 tablespoon chili powder. Cook 1 minute, until fragrant.', minutes: 1 },
      { text: 'Pour in ½ cup tomato sauce. Lower the heat and simmer 20 minutes, stirring now and then, until the sauce is thick and clings to the meat.', minutes: 20 },
      { text: 'Warm 12 corn tortillas in a dry pan, 30 seconds on each side.', minutes: null },
      { text: 'Fill the tortillas with beef, 1 cup cheese and 2 cups lettuce.', minutes: null },
    ],
  },
  // For the search of the bank, which reads the ingredients too.
  ...(asked('recipes') ? [{ id: 'b7', servings: '', link: 'https://example.com/7', checkedAt: 1, ingredients: [line('4 cups chicken stock', '4 cups', 'chicken stock'), line('1 can tomatoes', '1 can', 'tomatoes')], steps: [{ text: 'Simmer 15 minutes, then blend.', minutes: 15 }] }] : [])],
  recipeDrafts: [],
  recipePrompts: asked('recipes') ? [{ id: 'a-soup-for-a-cold-day', text: 'A soup for a cold day', usedAt: 2 }, { id: 'dinner-with-ground-beef', text: 'Dinner with ground beef', usedAt: 1 }] : [],
  notes: [{ id: 'n1', text: 'Wifi for guests is on the fridge.\nSpare key: ask next door.', updatedAt: 1 }],
};
// Two parts of the screen can watch the same list, as with Firestore.
const watchers = new Set<{ name: ListName; onChange: (items: never[]) => void }>();
const announce = (name: ListName) => watchers.forEach((w) => w.name === name && w.onChange([...lists[name]] as never[]));

const earlier = (id: string, choreId: string, day: Day, text: string, state: ChoreRecord['state'] = 'done'): ChoreRecord =>
  ({ id, choreId, person: 'alex', by: ['alex'], due: day, doneOn: day, state, stars: 1, text, at: toDate(day).getTime() });
let log = [-2, -1].map((n) => addDays(today, n)).map((day) => earlier(`c1_alex_${day}`, 'c1', day, 'Feed the cat'));
// All chores of last week are done. On Monday of this week "Tidy your room" was missed.
if (asked('report')) {
  const on = (n: number, id: string, text: string, stars: number) => ({ ...earlier(`${id}_alex_${addDays(choreWeek(today), n)}`, id, addDays(choreWeek(today), n), text), stars });
  log.push(...[-7, -5, -2, 0].map((n) => on(n, 'c6', 'Empty the dishwasher', 1)), ...[-7, -5, -2].map((n) => on(n, 'c7', 'Tidy your room', 2)));
}
log.push(earlier('bonus1', '', addDays(today, -1), 'Helped a friend', 'bonus'));
if (asked('kids')) log.push({ ...earlier('bonus2', '', today, 'Good manners', 'bonus'), person: 'kim', by: ['kim'], stars: 6 }, { ...earlier('bonus3', '', today, 'Set the table', 'bonus'), person: 'lee', by: ['lee'], stars: 2 });
log.push({ ...routineRecord(lists.routines[0]!, 'alex', today), at: 0, checked: { s1: true, s2: true } });
const dinnerOn = (n: number, mealId: string, name: string, kind: MealKind = 'dinner'): Dinner => toDinner(addDays(today, n), kind, mealId, name);
let dinners = [dinnerOn(-1, 'm3', 'Chicken and rice'), dinnerOn(0, 'm1', 'Tacos'), dinnerOn(2, 'm2', 'Pizza'), dinnerOn(3, '', 'Leftovers'),
  // `&meals` = other meals than dinner.
  ...(asked('meals') ? [dinnerOn(0, '', 'Oatmeal', 'breakfast'), dinnerOn(-2, '', 'Pizza take out', 'lunch'), dinnerOn(1, '', 'Bagels', 'breakfast'), dinnerOn(1, '', 'Sandwiches', 'lunch')] : [])];
let notifyDinners: ((dinners: Dinner[]) => void) | undefined;
const logWatchers = new Set<(records: ChoreRecord[]) => void>();
const notifyLog = (records: ChoreRecord[]) => logWatchers.forEach((onChange) => onChange(records));
function finish(id: string, change: (finishedBy: Record<string, Day>) => void) {
  lists.chores = lists.chores.map((c) => {
    if (c.id !== id) return c;
    const finishedBy = { ...c.finishedBy };
    change(finishedBy);
    return { ...c, finishedBy };
  });
  announce('chores');
}

const SPRINGFIELDS: Town[] = [
  { name: 'Springfield, Illinois', latitude: 39.8, longitude: -89.64 },
  { name: 'Springfield, Missouri', latitude: 37.22, longitude: -93.3 },
  { name: 'Springfield, Massachusetts', latitude: 42.1, longitude: -72.59 },
];
const PLACES: (Place & { address: string })[] = [
  { id: 'library', name: 'City Library', area: 'Main Street, Springfield, IL', hasName: true, address: '120 Main St, Springfield, IL 62701' },
  { id: 'rink', name: 'City Ice Rink and Community Center', area: 'North Grand Avenue East, Springfield, IL', hasName: true, address: '4500 N Grand Ave E, Springfield, IL 62702' },
  { id: 'elm', name: '12 City Park Road', area: 'Springfield, IL', hasName: false, address: '12 City Park Rd, Springfield, IL 62704' },
  { id: 'slow', name: 'Slow Food Market', area: 'Oak Street, Springfield, IL', hasName: true, address: '9 Oak St, Springfield, IL 62703' },
];
let town = asked('notown') ? null : SPRINGFIELDS[0]!;
let night = readNight(undefined);
// Three weeks of stars, and 140 to spend. The family spends together with &household.
const starStart = addDays(choreWeek(today), -21);
let stars: StarSettings = { children: { alex: { allDone: 3, weekBonus: 5 } }, spendFrom: asked('household') ? 'household' : 'child', start: starStart,
  // Alex has 140 saved: one reward is ready, and Kim is on the way to another.
  saving: asked('rewards') ? { alex: 'ice', kim: 'movie', household: 'park' } : {} };
// Several parts of the screen watch the stars, as with Firestore.
const starWatchers = new Set<(settings: StarSettings) => void>();
const notifyStars = (settings: StarSettings) => starWatchers.forEach((onChange) => onChange(settings));
let notifyNight: ((night: Night) => void) | undefined;
let notifyTown: ((town: Town | null) => void) | undefined;
/** In the format of Open-Meteo: a cold clear morning, rain from 4 PM, and snow in two days. */
function madeUpWeather() {
  const first = toDate(toDay(new Date())).getTime() / 1000;
  const hours = Array.from({ length: 9 * 24 }, (_, i) => i);
  const rains = (i: number) => i >= 16 && i < 21;
  return {
    timezone: timeZone(),
    current: { time: Date.now() / 1000, temperature_2m: 41.6, weather_code: 2, is_day: 1 },
    hourly: {
      time: hours.map((i) => first + i * 3600),
      temperature_2m: hours.map((i) => Math.round(43 - 11 * Math.cos(((i % 24) - 3) * (Math.PI / 12)))),
      weather_code: hours.map((i) => (rains(i) ? 61 : i % 24 < 10 ? 2 : 3)),
      is_day: hours.map((i) => (i % 24 >= 7 && i % 24 < 17 ? 1 : 0)),
      precipitation_probability: hours.map((i) => (rains(i) ? 60 : 5)),
    },
    daily: {
      time: Array.from({ length: 9 }, (_, i) => toDate(addDays(toDay(new Date()), i)).getTime() / 1000),
      weather_code: [61, 3, 73, 0, 1, 45, 95, 2, 0],
      temperature_2m_max: [54.6, 48, 31, 39, 44, 47, 52, 50, 49],
      temperature_2m_min: [32.1, 30, 19, -4, 25, 33, 38, 36, 35],
      precipitation_probability_max: [60, 10, 80, 0, 5, 15, 45, 10, 0],
    },
  };
}

/** The real ones around the time of the tests. December 24 has two. */
const HOLIDAYS: Holiday[] = [
  { day: '2026-12-25', name: 'Christmas Day', isPublic: true },
  { day: '2027-01-01', name: 'New Year\'s Day', isPublic: true },
  { day: '2027-01-18', name: 'Martin Luther King Jr. Day', isPublic: true },
  { day: '2027-02-14', name: 'Valentine\'s Day', isPublic: false },
  { day: '2027-07-04', name: 'Independence Day', isPublic: true },
  { day: '2027-07-05', name: 'Independence Day (observed)', isPublic: true },
  { day: '2027-10-11', name: 'Columbus Day', isPublic: true },
  { day: '2027-10-31', name: 'Halloween', isPublic: false },
  { day: '2027-11-25', name: 'Thanksgiving Day', isPublic: true },
  { day: '2027-11-26', name: 'Black Friday', isPublic: false },
  { day: '2027-12-24', name: 'Christmas Eve', isPublic: false },
  { day: '2027-12-24', name: 'Christmas Day (observed)', isPublic: true },
  { day: '2027-12-25', name: 'Christmas Day', isPublic: true },
];

const SCHOOL_DATES: SchoolDate[] = [
  { title: 'Conferences', from: '2027-01-12', to: '2027-01-12' },
  { title: 'No School MLK Jr. Day', from: '2027-01-18', to: '2027-01-18' },
  { title: '1-hour Early Dismissal', from: '2027-01-22', to: '2027-01-22' },
  { title: 'No School Winter Break', from: '2027-01-26', to: '2027-01-29' },
];

const game = (key: string, title: string, days: number, from: string, to: string, place: string): LinkedEvent =>
  ({ key, title, allDay: false, start: iso(addDays(today, days), from), end: iso(addDays(today, days), to), location: place, notes: '' });
const HOCKEY: LinkedAnswer = {
  isCut: false, byTime: false, events: [
    game('g1', 'Ice Hogs at Polar Kings', 0, '20:15', '21:30', '4500 N Grand Ave E, Springfield, IL 62702'),
    game('g2', 'Polar Kings vs Blades', 2, '21:45', '23:00', ''),
    { ...game('g3', 'Winter tournament', 9, '08:00', '09:00', ''), allDay: true, start: addDays(today, 9), end: addDays(today, 12) },
  ],
};
const SOCCER: LinkedAnswer = { isCut: false, byTime: false, events: [game('s1', 'Indoor soccer', 0, '17:00', '18:00', 'Gym')] };

export const demo: Backend = {
  watchChoreLog(_since, onChange) {
    logWatchers.add(onChange);
    onChange(log);
    return () => void logWatchers.delete(onChange);
  },
  async saveRecord(record, once) {
    log = [...log.filter((r) => r.id !== record.id), record];
    notifyLog(log);
    if (once) finish(record.choreId, (by) => (by[record.person] = record.doneOn));
  },
  async saveSteps(record, steps) {
    const checked = { ...log.find((r) => r.id === record.id)?.checked };
    for (const [step, done] of Object.entries(steps)) {
      if (done) checked[step] = true;
      else delete checked[step];
    }
    log = [...log.filter((r) => r.id !== record.id), { ...record, checked }];
    notifyLog(log);
  },
  async removeRecord({ id, person, choreId }, once) {
    log = log.filter((r) => r.id !== id);
    notifyLog(log);
    if (once) finish(choreId, (by) => delete by[person]);
  },
  watchList(name, onChange) {
    const watcher = { name, onChange: onChange as (items: never[]) => void };
    watchers.add(watcher);
    announce(name);
    return () => void watchers.delete(watcher);
  },
  async addItem(name, item) {
    // As in Firestore, the same ID writes over the old one.
    (lists as Record<ListName, { id: string }[]>)[name] = [...lists[name].filter((i) => i.id !== item.id), item];
    announce(name);
  },
  async changeItem(name, id, change) {
    (lists as Record<ListName, { id: string }[]>)[name] = lists[name].map((i) => (i.id === id ? { ...i, ...change } : i));
    announce(name);
  },
  async removeItems(name, ids) {
    (lists as Record<ListName, { id: string }[]>)[name] = lists[name].filter((i) => !ids.includes(i.id));
    announce(name);
  },
  async saveGroceries({ lists: saved = [], items = [], archive = [], moves = [], removeLists = [], removeItems = [], removeArchive = [] }) {
    for (const l of saved) await demo.addItem('groceryLists', l);
    for (const i of items) await demo.addItem('grocery', i);
    for (const { id, list } of moves) await demo.changeItem('grocery', id, { list, done: false });
    for (const l of archive) await demo.addItem('groceryArchive', l);
    await demo.removeItems('groceryLists', removeLists);
    await demo.removeItems('grocery', removeItems);
    await demo.removeItems('groceryArchive', removeArchive);
  },
  async savePlan(id, fields) {
    await demo.addItem('plans', { ...lists.plans.find((p) => p.id === id), ...fields, id });
  },
  watchDinners(_since, onChange) {
    notifyDinners = onChange;
    onChange(dinners);
    return () => (notifyDinners = undefined);
  },
  async saveDinners(save, remove) {
    const changed = [...save.map((d) => d.id), ...remove];
    dinners = [...dinners.filter((d) => !changed.includes(d.id)), ...save];
    notifyDinners?.(dinners);
  },
  async listEvents(from, to) {
    await wait();
    if (!navigator.onLine) throw new Error('No connection.');
    const [a, b] = [Date.parse(from), Date.parse(to)];
    return [...store.values()]
      .flatMap((e) => (e.seriesId ? [e] : occurrences(e, a, b).filter((o) => o.id === e.id || !store.has(o.id))))
      .filter((e) => !removed.has(e.id));
  },
  async listComingUp() {
    // For the tests, which count the readings.
    console.debug('listComingUp');
    await wait();
    if (!navigator.onLine || asked('nocoming')) throw new Error('No connection.');
    return (await demo.listEvents(new Date().toISOString(), toDate(addDays(toDay(new Date()), 400)).toISOString())).filter((e) => e.remind);
  },
  async listHolidays() {
    await wait();
    if (asked('noholidays')) throw new Error('No answer.');
    return HOLIDAYS;
  },
  async listSchoolDays() {
    await wait();
    if (asked('noschool')) throw new Error('The school calendar did not answer.');
    return SCHOOL_DATES;
  },
  async trySchoolLink(_id, link) {
    await wait();
    if (!link.startsWith('https://') || !link.endsWith('.ics')) throw new Error('This is not a calendar link. It starts with https:// or webcal://.');
    return SCHOOL_DATES;
  },
  async changeSchool(id, changes) {
    lists.schools = lists.schools.map((s) => {
      if (s.id !== id) return s;
      const next = structuredClone(s) as unknown as Record<string, Record<string, unknown>>;
      for (const [path, value] of Object.entries(changes)) {
        const [part, key] = path.split('.') as [string, string?];
        if (key === undefined) (next as Record<string, unknown>)[part] = value;
        else if (value === undefined) delete next[part]![key];
        else next[part]![key] = value;
      }
      return next as unknown as typeof s;
    });
    announce('schools');
  },
  async listLinkedEvents(id) {
    // For the tests, which count the readings.
    console.debug('listLinkedEvents', id);
    await wait();
    if (asked('nolinked')) throw new Error('The calendar did not answer.');
    return id === 'soccer' ? SOCCER : HOCKEY;
  },
  async tryCalendarLink(_id, link) {
    await wait();
    if (!/^(https|webcal):\/\/.*\.ics$/.test(link)) throw new Error('This is not a calendar link. It starts with https:// or webcal://.');
    if (link.includes('empty')) return { events: [], isCut: false, byTime: null };
    return { ...HOCKEY, byTime: link.includes('newids') };
  },
  async setGoing(id, calendar, person, notAt) {
    const { [person]: _, ...out } = lists.notGoing.find((a) => a.id === id)?.out ?? {};
    await demo.addItem('notGoing', { id, calendar, out: notAt ? { ...out, [person]: notAt } : out });
  },
  async getEvent(id) {
    await wait();
    const [series, n] = id.split('_');
    return store.get(id) ?? occurrences(store.get(series!)!, Date.now(), Date.now() + 400 * 86_400_000).find((e) => e.id === `${series}_${n}`)!;
  },
  async saveEvent({ id, draft }) {
    await wait();
    failIfAsked();
    const seriesId = store.has(id) ? undefined : id.split('_')[0];
    const old = store.get(id) ?? (seriesId && store.has(seriesId) ? { ...store.get(seriesId)!, seriesId, repeat: 'none' as const } : undefined);
    store.set(id, toEvent(id, draft, old));
  },
  async deleteEvent(id) {
    await wait();
    failIfAsked();
    removed.add(id);
    store.delete(id);
  },
  watchCategories(onChange) {
    notify = onChange;
    onChange(categories);
    return () => (notify = undefined);
  },
  async saveCategories(next) {
    categories = next;
    notify?.(next);
  },
  async readRecipe({ mealId: id, link = '', text = '' }) {
    if (link.includes('limit')) throw new Error('That is enough for today. Try again tomorrow.');
    const save = (fields: Omit<Lists['recipeDrafts'], 'id'>) => demo.addItem('recipeDrafts', { id, ...fields });
    const startedAt = Date.now();
    await save({ state: 'reading', startedAt });
    await new Promise((resolve) => setTimeout(resolve, 1500));
    if (link.includes('blocked')) return save({ state: 'failed', startedAt, problem: 'This site does not let AI readers open its pages.' });
    if (text.includes('nothing')) return save({ state: 'failed', startedAt, problem: 'No recipe found in this text.' });
    // As the function does it: a page with "pho" in its link has no line to check.
    if (!link.includes('pho')) return save({ state: 'ready', startedAt, recipe: { ...READ, link } });
    await demo.addItem('recipes', { id, ...READ, ingredients: READ.ingredients.filter((i) => !i.check), link, checkedAt: 0 });
    await demo.removeItems('recipeDrafts', [id]);
    const meal = lists.meals.find((m) => m.id === id);
    if (meal?.autoName) await demo.changeItem('meals', id, { name: 'Chicken pho', autoName: false });
    if (meal && !meal.group) await demo.changeItem('meals', id, { group: 'soups' });
  },
  // The made-up Claude: four ideas, and the recipe of the reader with the name of the idea. "no rice" takes the rice out.
  async askIdeas(request) {
    console.debug('askIdeas', request.job);
    const { ask, change = '' } = request;
    // &lowlimit: the day has only two calls left.
    if (ask.includes('limit') || (asked('lowlimit') && ++asks > 2)) throw new Error('That is enough for today. Try again tomorrow.');
    await new Promise((resolve) => setTimeout(resolve, 1500));
    if (ask.includes('weather')) return { problem: 'Claude has no ideas for this request. Ask for a kind of meal or food.' };
    if (request.job === 'ideas') {
      const names = request.before?.length ? ['Veggie fried rice', 'Baked ziti', 'Turkey chili', 'Fish tacos'] : ['Lemon chicken and rice', 'Bean quesadillas', 'Sausage pasta', 'Egg fried rice'];
      return { ideas: names.map((name, n) => ({ name, line: `${ask}: a family dish${change && `, ${change}`}.`, minutes: 25 + 20 * n })) };
    }
    const without = /^no (\w+)/i.exec(change)?.[1]?.toLowerCase();
    const from = request.job === 'change' ? request.written : { name: request.idea.name, group: 'mains' as const, recipe: { ...READ, ingredients: READ.ingredients.map(({ check: _, ...i }) => i) } };
    return { written: { ...from, recipe: { ...from.recipe, ingredients: from.recipe.ingredients.filter((i) => !without || !i.line.includes(without)) } } };
  },
  watchTown(onChange) {
    notifyTown = onChange;
    onChange(town);
    return () => (notifyTown = undefined);
  },
  async saveTown(next) {
    failIfAsked();
    town = next;
    notifyTown?.(town);
  },
  async findPlaces({ text }) {
    // For the tests, which count the searches.
    console.debug('findPlaces', text);
    await wait();
    if (asked('noplaces')) throw new Error('The place search did not answer.');
    if (text.startsWith('slow')) await new Promise((resolve) => setTimeout(resolve, 1200));
    return PLACES.filter((p) => p.name.toLowerCase().includes(text.trim().toLowerCase()));
  },
  async getPlace(id) {
    await wait();
    if (asked('noaddress')) throw new Error('The place search did not answer.');
    return PLACES.find((p) => p.id === id)!.address;
  },
  watchNight(onChange) {
    notifyNight = onChange;
    onChange(night);
    return () => (notifyNight = undefined);
  },
  async saveNight(next) {
    failIfAsked();
    night = next;
    notifyNight?.(night);
  },
  watchStars(onChange) {
    starWatchers.add(onChange);
    onChange(stars);
    return () => void starWatchers.delete(onChange);
  },
  async saveBonuses(child, bonuses) {
    failIfAsked();
    stars = { ...stars, children: { ...stars.children, [child]: bonuses } };
    notifyStars(stars);
  },
  async saveStars(fields) {
    failIfAsked();
    // As Firestore does with `merge`: a pick changes only its own field.
    stars = { ...stars, ...fields, saving: Object.fromEntries(Object.entries({ ...stars.saving, ...fields.saving }).filter(([, prize]) => prize)) };
    notifyStars(stars);
  },
  async listChoreLog(from, to) {
    return log.filter((r) => from <= r.doneOn && r.doneOn < to);
  },
  async findTowns(text) {
    await wait();
    if (!/^(springfield|62701)/i.test(text)) return [];
    return SPRINGFIELDS;
  },
  async getWeather() {
    await wait();
    if (asked('noweather')) throw new Error('No answer.');
    return madeUpWeather();
  },
  signOut: () => location.assign('/'),
};
