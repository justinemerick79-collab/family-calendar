import { expect, test, type App } from './app';

// The demo child has 3 stars of 5 this week. "Return the library books" gives 2 and "Feed the cat" gives 1.
const group = (app: App, name: string) => app.page.getByRole('region', { name: 'Tasks' }).getByRole('group', { name });
const row = (app: App) => group(app, 'Alex').getByRole('button', { name: /Stars/ });
const box = (app: App, person: string, chore: string) => group(app, person).getByRole('checkbox', { name: new RegExp(chore) });
const press = (app: App, name: string) => app.sheet().getByRole('button', { name, exact: true }).click();
const start = async (app: App) => {
  await app.open();
  await app.openList('Tasks');
};
const nextMonday = async (app: App) => {
  await app.page.clock.setSystemTime(new Date('2027-01-18T08:00:00-08:00'));
  await app.page.clock.runFor(6000);
};

test('a check adds its stars at once, earns the reward, and a second tap takes them back', async ({ app }) => {
  await start(app);
  await expect(row(app)).toContainText('Pick the movie: 3 of 5 stars');
  await box(app, 'Alex', 'library').click();
  await expect(row(app)).toContainText('5 of 5');
  await expect(row(app)).toContainText('Earned: Pick the movie');
  await box(app, 'Alex', 'library').click();
  await expect(row(app)).toContainText('3 of 5');
  await expect(row(app)).not.toContainText('Earned');
});

test('adults have no stars, and "Anyone" gives them to the child who did it', async ({ app }) => {
  await start(app);
  await expect(group(app, 'Sam')).not.toContainText(/star/i);
  await box(app, 'Sam', 'gate').click();
  await expect(row(app)).toContainText('3 of 5');
  await box(app, 'Anyone', 'plants').click();
  await press(app, 'Alex');
  await expect(row(app)).toContainText('4 of 5');
});

test('the week shows each day and what each star was for', async ({ app }) => {
  await start(app);
  await row(app).click();
  await expect(app.sheet().getByRole('listitem', { name: 'Tuesday: 2 stars' })).toBeVisible();
  await expect(app.sheet().getByRole('listitem', { name: 'Thursday: not yet' })).toBeVisible();
  await expect(app.sheet()).toContainText('Helped a friend');
  await expect(app.sheet()).toContainText('Last week: 0');
});

test('a parent changes the reward, adds and removes stars on a phone, and the wall offers none of it', async ({ app, page }) => {
  await start(app);
  await row(app).click();
  const buttons = app.sheet().getByRole('button');
  if (app.isWall) {
    await expect(buttons).toHaveText(['Close']);
    return;
  }
  await press(app, 'Give extra stars');
  await app.sheet().getByLabel('What for?').fill('Shared a toy');
  await press(app, 'Give 1 star');
  await expect(app.sheet()).toContainText('4 of 5');
  await press(app, 'Remove Shared a toy');
  await expect(app.sheet()).toContainText('3 of 5');

  await press(app, 'Change reward');
  await expect(app.sheet().getByRole('button', { name: 'Save reward' })).toBeInViewport({ ratio: 1 });
  await press(app, 'One star more');
  await app.sheet().getByLabel('Reward').fill('Ice cream');
  await press(app, 'Save reward');
  await expect(app.sheet()).toContainText('3 of 5');
  await expect(app.sheet()).toContainText('From Monday: Ice cream, 6 stars');
  await press(app, 'Close');
  await nextMonday(app);
  await expect(row(app)).toContainText('0 of 6');
  await expect(page.getByText('last week')).toHaveCount(0);
});

test('a reward can be corrected for this week, and stars can be paused', async ({ app }) => {
  await start(app);
  await row(app).click();
  if (app.isWall) return;
  await press(app, 'Change reward');
  await press(app, 'This week');
  await press(app, 'One star less');
  await press(app, 'Save reward');
  await expect(app.sheet()).toContainText('3 of 4');
  await press(app, 'Pause stars');
  await press(app, 'Close');
  await expect(row(app)).toHaveText('Stars are paused');
  await row(app).click();
  await press(app, 'Start stars again');
  await expect(app.sheet()).toContainText('3 of 4');
});

test('the reward can be empty, to only count stars', async ({ app, page }) => {
  await start(app);
  if (app.isWall) return;
  await row(app).click();
  await press(app, 'Change reward');
  await app.sheet().getByLabel('Reward').fill('');
  await press(app, 'This week');
  await press(app, 'Save reward');
  await press(app, 'Close');
  await expect(row(app)).toHaveText('Stars: 3 of 5 stars');
  await box(app, 'Alex', 'library').click();
  await expect(row(app)).toContainText('All stars earned');
  await nextMonday(app);
  await expect(page.getByText('last week')).toHaveCount(0);
});

test('a reward from last week is not forgotten', async ({ app, page }) => {
  await start(app);
  await box(app, 'Alex', 'library').click();
  await nextMonday(app);
  await expect(row(app)).toContainText('0 of 5');
  const line = page.getByText('Alex earned a reward last week: Pick the movie');
  await expect(line).toBeVisible();
  const give = page.getByRole('button', { name: 'Reward given' });
  if (app.isWall) return expect(give).toHaveCount(0);
  await give.click();
  await expect(line).toHaveCount(0);
  await page.getByRole('button', { name: 'Undo', exact: true }).click();
  await expect(line).toBeVisible();
});

test('a chore can give no stars or up to three, only when a child can do it', async ({ app, page }) => {
  await start(app);
  await page.getByRole('button', { name: 'Add task' }).click();
  const stars = app.sheet().getByRole('group', { name: 'Stars' });
  await expect(stars).toBeVisible();
  await press(app, 'Sam');
  await expect(stars).toHaveCount(0);
  await press(app, 'Alex');
  await app.sheet().getByLabel('Chore', { exact: true }).fill('Sweep');
  await stars.getByRole('button', { name: '3' }).click();
  await press(app, 'Save');
  await expect(box(app, 'Alex', 'Sweep')).toContainText('3 stars');
  await expect(box(app, 'Sam', 'Sweep')).not.toContainText('star');
  await box(app, 'Alex', 'Sweep').click();
  await expect(row(app)).toContainText('6 of 5');
});

for (const look of ['light', 'dark']) test(`the star is clear on its background in the ${look} look`, async ({ app, page }) => {
  await page.addInitScript((choice) => localStorage.setItem('family-calendar-look', JSON.stringify({ choice })), look);
  await app.open();
  const lowest = await page.evaluate(() => {
    const style = getComputedStyle(document.documentElement);
    const light = (name: string) => {
      const hex = style.getPropertyValue(name).trim();
      const [r, g, b] = [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
      return 0.2126 * r! + 0.7152 * g! + 0.0722 * b! + 0.05;
    };
    return Math.min(...['--raised', '--panel'].map((back) => Math.max(light('--star') / light(back), light(back) / light('--star'))));
  });
  expect(lowest).toBeGreaterThanOrEqual(3);
});

const card = (app: App) => app.page.getByRole('list', { name: 'Stars this week' });
const column = (app: App, name: string) => app.page.locator('.chore-board').getByRole('group', { name });

test('all chores of a chore time give the child a bonus once, and an opened chore takes it back', async ({ app, page }) => {
  await app.open('&choretime');
  await app.openList('Tasks');
  await column(app, 'Alex').getByRole('checkbox', { name: /dishwasher/ }).click();
  await expect(column(app, 'Alex')).toContainText('1 of 2');
  await column(app, 'Alex').getByRole('checkbox', { name: /Tidy your room/ }).click();
  await expect(column(app, 'Alex')).toContainText('All done · +3 stars');
  // 3 from before, 1 and 2 for the chores, 3 for the bonus.
  if (app.isWall) await expect(card(app)).toContainText('9');
  await column(app, 'Alex').getByRole('checkbox', { name: /dishwasher/ }).click();
  await expect(column(app, 'Alex')).toContainText('1 of 2');
  if (app.isWall) await expect(card(app).getByRole('listitem')).toHaveAccessibleName('Alex: 5 this week');
  // An adult gets no stars.
  await column(app, 'Sam').getByRole('checkbox', { name: /Vacuum/ }).click();
  await expect(column(app, 'Sam')).toContainText('All done');
  await expect(column(app, 'Sam')).not.toContainText('star');
  await expect(page.getByText('Sam:', { exact: false }).and(page.getByRole('listitem'))).toHaveCount(0);
});

test('the wall shows the stars of the week in all sections, with the sidebar open or closed', async ({ app, page }) => {
  await app.open('&kids');
  if (!app.isWall) return;
  await expect(card(app).getByRole('listitem')).toHaveCount(3);
  await expect(card(app).getByRole('listitem').nth(1)).toHaveAccessibleName('Kim: 6 this week');
  await expect(card(app).getByRole('button')).toHaveCount(0);
  for (const list of ['Tasks', 'Groceries', 'Notes'] as const) {
    await app.openList(list);
    await expect(card(app)).toBeVisible();
  }
  await page.getByRole('button', { name: 'Hide sidebar' }).click();
  await expect(page.locator('.sidebar')).toHaveCount(0);
  await expect(card(app)).toContainText('Lee2');
});

test('a parent gives several extra stars and sets the bonus numbers on a phone', async ({ app }) => {
  await start(app);
  await row(app).click();
  if (app.isWall) return;
  await press(app, 'Give extra stars');
  await app.sheet().getByLabel('What for?').fill('Good manners');
  const stars = app.sheet().getByRole('group', { name: 'Stars', exact: true });
  for (let n = 0; n < 3; n++) await stars.getByRole('button', { name: 'One star more' }).click();
  await press(app, 'Give 4 stars');
  await expect(app.sheet()).toContainText('7 of 5');
  await expect(app.sheet()).toContainText('4 stars · Bonus');

  await press(app, 'Bonuses');
  const chores = app.sheet().getByRole('group', { name: 'Bonus for all chores at chore time' });
  await expect(chores.getByRole('status')).toHaveText('3');
  await chores.getByRole('button', { name: 'One star less' }).click();
  await expect(chores.getByRole('status')).toHaveText('2');
  const week = app.sheet().getByRole('group', { name: 'Bonus for all daily tasks in a week' });
  for (let n = 0; n < 5; n++) await week.getByRole('button', { name: 'One star more' }).click();
  await expect(week.getByRole('status')).toHaveText('10');
  await expect(week.getByRole('button', { name: 'One star more' })).toBeDisabled();
});
