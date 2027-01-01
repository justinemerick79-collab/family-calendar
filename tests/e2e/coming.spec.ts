import AxeBuilder from '@axe-core/playwright';
import { expect, test, type App } from './app';

const full = { tag: '@full' };
const buttons = (app: App) => app.page.getByRole('region', { name: 'Coming up' }).getByRole('button');
const more = (app: App) => buttons(app).filter({ hasText: /^\d+ more$/ });
const lines = (app: App) => buttons(app).filter({ hasNotText: /^\d+ more$/ });
const line = (app: App, name: string) => lines(app).filter({ hasText: name });
/** A line that has no room on the wall is behind "1 more". */
const openLine = async (app: App, name: string) => {
  await expect(lines(app).first()).toBeVisible();
  if (await line(app, name).count()) return line(app, name).click();
  await more(app).click();
  await app.sheet().getByRole('button', { name: new RegExp(name) }).click();
};
const press = (app: App, name: string) => app.sheet().getByRole('button', { name, exact: true }).click();
async function newBirthday(app: App) {
  await app.page.getByRole('button', { name: '+ Add' }).click();
  await press(app, 'Birthday');
}
async function pick(app: App, day: string, value: string) {
  if (!app.isWall) return app.sheet().getByLabel('Day', { exact: true }).last().fill(value);
  await app.sheet().getByRole('button', { name: /^Day: / }).click();
  await app.sheet().getByRole('button', { name: day, exact: true }).click();
}

test('adds a birthday, changes it, and deletes all its years', async ({ app, page }) => {
  await app.open();
  await expect(page.getByText('Coming up')).toHaveCount(0);
  await newBirthday(app);
  await press(app, 'Save');
  await expect(app.sheet().getByRole('alert')).toHaveText('Type a name.');
  await app.sheet().getByLabel('Name').fill('Morgan');
  await pick(app, 'January 23', '2027-01-23');
  await app.sheet().getByLabel('Year of birth').fill('2015');
  await expect(app.sheet()).toContainText('Next: Sat, Jan 23, 2027, turns 12');
  await press(app, 'Save');
  await expect(app.sheet()).toHaveCount(0);
  await expect(line(app, "Morgan's birthday, turns 12")).toContainText('in 10 days');

  await line(app, 'Morgan').click();
  await expect(app.sheet()).toContainText('Turns 12');
  await expect(app.sheet()).toContainText('Repeats every year on January 23');
  await press(app, 'Edit');
  await expect(app.sheet()).toHaveAccessibleName('Edit birthday');
  await expect(app.sheet().getByLabel('Name')).toHaveValue('Morgan');
  await expect(app.sheet().getByLabel('Year of birth')).toHaveValue('2015');
  await app.sheet().getByLabel('Name').fill('Jamie');
  await pick(app, 'January 21', '2027-01-21');
  await press(app, 'Save');
  await expect(line(app, "Jamie's birthday, turns 12")).toContainText('in 8 days');
  await expect(line(app, 'Morgan')).toHaveCount(0);

  await line(app, 'Jamie').click();
  await press(app, 'Delete');
  await press(app, 'Yes, all years');
  await expect(app.sheet()).toHaveCount(0);
  await expect(page.getByText('Coming up')).toHaveCount(0);
});

test('shows what comes next with the nearest first, and a wrong year is refused', async ({ app }) => {
  await app.open('&coming');
  // The demo day is full, and the star cards stand above: the wall has room for two lines, and the third is behind "1 more".
  await expect(lines(app)).toHaveCount(app.isWall ? 2 : 3);
  await expect(lines(app).nth(0)).toContainText("Grandpa's birthdayTomorrow");
  await expect(lines(app).nth(1)).toContainText("Riley's birthday, turns 8in 8 days");
  if (app.isWall) {
    await expect(more(app)).toHaveText('1 more');
    await expect(lines(app).last()).toBeInViewport({ ratio: 1 });
    expect(await app.page.locator('.today-part').evaluate((part) => part.scrollHeight - part.clientHeight)).toBe(0);
  } else await expect(lines(app).nth(2)).toContainText('Beach tripin 200 days');
  await line(app, 'Riley').click();
  await press(app, 'Edit');
  await app.sheet().getByLabel('Year of birth').fill('2031');
  await press(app, 'Save');
  await expect(app.sheet().getByRole('alert')).toHaveText('This year of birth is not right.');
});

test('"All set" takes the line away until somebody wants it back', async ({ app, page }) => {
  await app.open('&coming');
  await line(app, 'Riley').click();
  await press(app, 'All set');
  await expect(app.sheet()).toContainText('In 8 days · All set');
  await press(app, 'Close');
  await expect(line(app, 'Riley')).toHaveCount(0);
  await expect(lines(app)).toHaveCount(2);
  const birthday = page.locator('.view').getByRole('button', { name: /Riley's birthday/ });
  if (app.isWall) await birthday.click();
  else {
    await app.day('January 21').click();
    await app.sheet().getByRole('button', { name: /Riley's birthday/ }).click();
  }
  await press(app, 'Remind us again');
  await press(app, 'Close');
  await expect(line(app, 'Riley')).toHaveCount(1);
});

test('gift ideas show on a phone and never on the wall', async ({ app }) => {
  await app.open('&coming');
  await line(app, 'Riley').click();
  await press(app, 'Edit');
  const gifts = app.sheet().getByLabel(/^Gift ideas/);
  if (app.isWall) return expect(gifts).toHaveCount(0);
  await gifts.fill('A telescope');
  await press(app, 'Save');
  await expect(app.sheet()).toHaveCount(0);
  await expect(app.page.locator('.sidebar')).not.toContainText('telescope');
  await line(app, 'Riley').click();
  await expect(app.sheet()).toContainText('A telescope');
  await press(app, 'Edit');
  await expect(gifts).toHaveValue('A telescope');
});

test('gift ideas from another device stay, and an old date gives no year of birth', full, async ({ app, page }) => {
  await app.open('&coming');
  await line(app, 'Grandpa').click();
  await press(app, 'Edit');
  await expect(app.sheet()).toHaveAccessibleName('Edit birthday');
  await page.evaluate(() => import('/src/demo.ts' as string).then(({ demo }) => demo.savePlan('grandpa', { gifts: 'A warm hat' })));
  await press(app, '1 month before');
  await press(app, 'Save');
  await expect(app.sheet()).toHaveCount(0);
  await line(app, 'Grandpa').click();
  if (app.isWall) await expect(app.sheet()).not.toContainText('hat');
  else await expect(app.sheet()).toContainText('A warm hat');
  await press(app, 'Close');
  // A past day that a person tapped is not a day of birth.
  await newBirthday(app);
  await app.sheet().getByLabel('Name').fill('Morgan');
  await expect(app.sheet()).not.toContainText('turns');
});

test('an edit from "Coming up" starts with the event as it is now', full, async ({ app, page }) => {
  await app.open('&coming');
  await openLine(app, 'Beach');
  // Another person changes it in Google Calendar.
  await page.evaluate(() => import('/src/demo.ts' as string).then(async ({ demo }) => {
    const { title: _, ...old } = await demo.getEvent('beach');
    await demo.saveEvent({ id: 'beach', isNew: false, draft: { ...old, title: 'Lake trip', colorId: null, timeZone: 'UTC' } });
  }));
  await press(app, 'Edit');
  await expect(app.sheet().getByLabel('Title')).toHaveValue('Lake trip');
});

test('counts the days to an event, but not to a weekly one', async ({ app }) => {
  await app.open();
  await app.page.getByRole('button', { name: '+ Add' }).click();
  await app.sheet().getByLabel('Title').fill('Big trip');
  const count = app.sheet().getByRole('group', { name: 'Count the days' });
  await expect(count.getByRole('button', { name: 'No', exact: true })).toHaveAttribute('aria-pressed', 'true');
  if (app.isWall) {
    await app.sheet().getByRole('button', { name: /^Start date/ }).click();
    await app.sheet().getByRole('button', { name: 'January 29', exact: true }).click();
  } else await app.sheet().getByLabel('Start date').fill('2027-01-29');
  const repeats = app.sheet().getByRole('group', { name: 'Repeats' });
  await repeats.getByRole('button', { name: 'Weekly', exact: true }).click();
  await expect(count).toHaveCount(0);
  await repeats.getByRole('button', { name: 'Does not repeat' }).click();
  await count.getByRole('button', { name: 'From now' }).click();
  await press(app, 'Save');
  await expect(line(app, 'Big trip')).toContainText('in 16 days');
  await line(app, 'Big trip').click();
  await press(app, 'Edit');
  await count.getByRole('button', { name: 'No', exact: true }).click();
  await press(app, 'Save');
  await expect(line(app, 'Big trip')).toHaveCount(0);
});

test('one person sees birthdays, and more than three lines open in a window', full, async ({ app, page }) => {
  await app.open('&coming&many');
  await page.getByRole('group', { name: 'Show' }).getByRole('button', { name: 'Alex' }).click();
  await expect(lines(app)).toHaveCount(app.isWall ? 2 : 3);
  await expect(more(app)).toHaveText(app.isWall ? '4 more' : '3 more');
  await more(app).click();
  await expect(app.sheet().getByRole('button', { name: /days|Tomorrow/ })).toHaveCount(6);
  await app.sheet().getByRole('button', { name: /Beach trip/ }).click();
  await expect(app.sheet()).toHaveAccessibleName('Beach trip');
});

test('with no connection the next day has the right number, and today is not "coming up"', full, async ({ app, page, context }) => {
  const readings: string[] = [];
  page.on('console', (message) => message.text() === 'listComingUp' && readings.push(message.text()));
  await app.open('&coming');
  await expect(lines(app)).toHaveCount(app.isWall ? 2 : 3);
  // Once, or two times in the test build of React.
  const first = readings.length;
  expect(first).toBeLessThanOrEqual(2);
  await page.clock.runFor(30 * 60_000);
  expect(readings).toHaveLength(first);
  await context.setOffline(true);
  await page.clock.setSystemTime(new Date('2027-01-14T08:00:00-08:00'));
  await page.clock.runFor(6000);
  await expect(lines(app)).toHaveCount(2);
  await expect(line(app, 'Riley')).toContainText('in 7 days');
  await expect(page.locator('.sidebar .cards')).toContainText("Grandpa's birthday");
  await context.setOffline(false);
});

test('a failed save keeps the form', full, async ({ app }) => {
  await app.open('&fail');
  await newBirthday(app);
  await app.sheet().getByLabel('Name').fill('Morgan');
  await press(app, 'Save');
  await expect(app.sheet().getByRole('alert')).toContainText('Google Calendar did not answer');
  await expect(app.sheet().getByLabel('Name')).toHaveValue('Morgan');
});

for (const look of ['light', 'dark'] as const) test(`birthdays have no accessibility failure, ${look}`, full, async ({ app, page }) => {
  await app.open('&coming&many');
  if (look === 'dark') {
    if (app.isWall) await page.getByRole('button', { name: 'Use dark look' }).click();
    else await page.emulateMedia({ colorScheme: 'dark' });
  }
  const check = async (place: string) => {
    const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
    expect(violations.map((v) => `${place}: ${v.id} ${v.nodes[0]!.target}`)).toEqual([]);
  };
  await check('coming up');
  const small = await buttons(app).evaluateAll((all, min) => all.filter((el) => el.getBoundingClientRect().height < min).length, app.isWall ? 76 : 44);
  expect(small).toBe(0);
  await line(app, 'Riley').click();
  await check('birthday');
  await press(app, 'Edit');
  await check('birthday form');
});
