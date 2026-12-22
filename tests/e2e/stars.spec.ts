import { expect, test, type App } from './app';

// The demo child has 3 stars of 5 this week. "Return the library books" gives 2 and "Feed the cat" gives 1.
const group = (app: App, name: string) => app.page.getByRole('region', { name: 'Chores' }).getByRole('group', { name });
const row = (app: App) => group(app, 'Alex').getByRole('button', { name: /Stars/ });
const box = (app: App, person: string, chore: string) => group(app, person).getByRole('checkbox', { name: new RegExp(chore) });
const press = (app: App, name: string) => app.sheet().getByRole('button', { name, exact: true }).click();
const start = async (app: App) => {
  await app.open();
  await app.openList('Chores');
};
const nextMonday = async (app: App) => {
  await app.page.clock.setSystemTime(new Date('2027-01-18T08:00:00-08:00'));
  await app.page.clock.runFor(6000);
};

test('a check adds its stars at once, reaches the goal, and a second tap takes them back', async ({ app }) => {
  await start(app);
  await expect(row(app)).toContainText('3 of 5');
  await box(app, 'Alex', 'library').click();
  await expect(row(app)).toContainText('5 of 5');
  await expect(row(app)).toContainText('Goal reached: Pick the movie');
  await box(app, 'Alex', 'library').click();
  await expect(row(app)).toContainText('3 of 5');
  await expect(row(app)).not.toContainText('Goal reached');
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

test('a parent changes the goal, adds and removes stars on a phone, and the wall offers none of it', async ({ app, page }) => {
  await start(app);
  await row(app).click();
  const buttons = app.sheet().getByRole('button');
  if (app.isWall) {
    await expect(buttons).toHaveText(['Close']);
    return;
  }
  await press(app, 'Add bonus star');
  await app.sheet().getByLabel('What for?').fill('Shared a toy');
  await press(app, 'Add star');
  await expect(app.sheet()).toContainText('4 of 5');
  await press(app, 'Remove Shared a toy');
  await expect(app.sheet()).toContainText('3 of 5');

  await press(app, 'Set goal');
  await expect(app.sheet().getByRole('button', { name: 'Save goal' })).toBeInViewport({ ratio: 1 });
  await press(app, 'One star more');
  await app.sheet().getByLabel('Reward').fill('Ice cream');
  await press(app, 'Save goal');
  await expect(app.sheet()).toContainText('3 of 5');
  await expect(app.sheet()).toContainText('From Monday: 6 stars, Ice cream');
  await press(app, 'Close');
  await nextMonday(app);
  await expect(row(app)).toContainText('0 of 6');
  await expect(page.getByText('last week')).toHaveCount(0);
});

test('a goal can be corrected for this week, and stars can be paused', async ({ app }) => {
  await start(app);
  await row(app).click();
  if (app.isWall) return;
  await press(app, 'Set goal');
  await press(app, 'This week');
  await press(app, 'One star less');
  await press(app, 'Save goal');
  await expect(app.sheet()).toContainText('3 of 4');
  await press(app, 'Pause stars');
  await press(app, 'Close');
  await expect(row(app)).toHaveText('Stars are paused');
  await row(app).click();
  await press(app, 'Start stars again');
  await expect(app.sheet()).toContainText('3 of 4');
});

test('a reward from last week is not forgotten', async ({ app, page }) => {
  await start(app);
  await box(app, 'Alex', 'library').click();
  await nextMonday(app);
  await expect(row(app)).toContainText('0 of 5');
  const line = page.getByText('Alex reached 5 stars last week: Pick the movie');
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
  await page.getByRole('button', { name: 'Add chore' }).click();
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
