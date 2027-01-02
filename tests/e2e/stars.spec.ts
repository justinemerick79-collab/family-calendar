import { expect, test, type App } from './app';

// The demo child has 3 stars this week and 140 to spend. "Return the library books" gives 2 and "Feed the cat" gives 1.
const group = (app: App, name: string) => app.page.getByRole('region', { name: 'Tasks' }).getByRole('group', { name });
const row = (app: App) => group(app, 'Alex').getByRole('button', { name: /Stars/ });
const box = (app: App, person: string, chore: string) => group(app, person).getByRole('checkbox', { name: new RegExp(chore) });
const press = (app: App, name: string) => app.sheet().getByRole('button', { name, exact: true }).click();
const card = (app: App) => app.page.getByRole('list', { name: 'Stars this week' });
const start = async (app: App) => {
  await app.open();
  await app.openList('Tasks');
};
const nextMonday = async (app: App) => {
  await app.page.clock.setSystemTime(new Date('2027-01-18T08:00:00-08:00'));
  await app.page.clock.runFor(6000);
};

test('a check adds its stars at once, and a second tap takes them back', async ({ app }) => {
  await start(app);
  await expect(row(app)).toHaveText('Stars: 3 starsthis week');
  await box(app, 'Alex', 'library').click();
  await expect(row(app)).toContainText('5 stars');
  await box(app, 'Alex', 'library').click();
  await expect(row(app)).toContainText('3 stars');
});

test('adults have no stars, and "Anyone" gives them to the child who did it', async ({ app }) => {
  await start(app);
  await expect(group(app, 'Sam')).not.toContainText(/star/i);
  await box(app, 'Sam', 'gate').click();
  await expect(row(app)).toContainText('3 stars');
  await box(app, 'Anyone', 'plants').click();
  await press(app, 'Alex');
  await expect(row(app)).toContainText('4 stars');
});

test('the week shows each day and what each star was for, and there is no weekly reward', async ({ app, page }) => {
  await start(app);
  await expect(page.getByText(/Pick the movie/)).toHaveCount(0);
  await row(app).click();
  await expect(app.sheet().getByRole('listitem', { name: 'Tuesday: 2 stars' })).toBeVisible();
  await expect(app.sheet().getByRole('listitem', { name: 'Thursday: not yet' })).toBeVisible();
  await expect(app.sheet()).toContainText('Helped a friend');
  await expect(app.sheet()).toContainText('This week: 3');
  await expect(app.sheet()).toContainText('Saved: 140');
  await expect(app.sheet()).toContainText('Last week: 0 stars');
  // The weekly reward is gone. A reward is now a thing to save for, which a parent adds.
  await expect(app.sheet().getByRole('button', { name: /reward/i })).toHaveText(app.isWall ? [] : ['+ Add reward']);
});

test('a parent adds and removes stars on a phone, and the wall offers none of it', async ({ app }) => {
  await start(app);
  await row(app).click();
  if (app.isWall) {
    await expect(app.sheet().getByRole('button')).toHaveText(['Close']);
    return;
  }
  await press(app, 'Give extra stars');
  await app.sheet().getByLabel('What for?').fill('Shared a toy');
  await press(app, 'Give 1 star');
  await expect(app.sheet()).toContainText('This week: 4');
  await press(app, 'Remove Shared a toy');
  await expect(app.sheet()).toContainText('This week: 3');
  await press(app, 'Pause stars');
  await press(app, 'Close');
  await expect(row(app)).toHaveText('Stars are paused');
  await row(app).click();
  await press(app, 'Start stars again');
  await expect(app.sheet()).toContainText('This week: 3');
});

test('on Monday the stars of the week go into the balance, and a correction of last week changes it', async ({ app }) => {
  await start(app);
  await box(app, 'Alex', 'library').click();
  await expect(row(app)).toContainText('5 stars');
  await nextMonday(app);
  await expect(row(app)).toContainText('0 stars');
  await row(app).click();
  await expect(app.sheet()).toContainText('Saved: 145');
  await expect(app.sheet()).toContainText('Last week: 5 stars');
  if (app.isWall) return;
  await press(app, 'Remove Helped a friend');
  await expect(app.sheet()).toContainText('Saved: 144');
});

test('a parent spends stars for a reward, not more than there are, and can take it back', async ({ app }) => {
  await start(app);
  await row(app).click();
  if (app.isWall) return;
  await press(app, 'Spend stars');
  const spend = app.sheet().getByRole('button', { name: /^Spend \d+ stars?$/ });
  await app.sheet().getByLabel('Stars', { exact: true }).fill('150');
  await app.sheet().getByLabel('What for?').fill('Ice cream');
  await expect(app.sheet().getByRole('alert')).toHaveText('Only 140 stars to spend');
  await expect(spend).toBeDisabled();
  await app.sheet().getByLabel('Stars', { exact: true }).fill('50');
  await spend.click();
  await expect(app.sheet()).toContainText('Saved: 90');
  await expect(app.sheet()).toContainText('Ice cream');
  await expect(app.sheet()).toContainText('50 stars');
  await press(app, 'Remove Ice cream');
  await expect(app.sheet()).toContainText('Saved: 140');
});

test('with "By the household" the family has one balance, and a reward takes from each child in proportion', async ({ app, page }) => {
  await app.open('&kids');
  if (app.isWall) {
    // Each child has the week and what is to spend.
    await expect(card(app).getByRole('listitem').first()).toHaveAccessibleName('Alex: 3 this week, 140 saved');
    await page.getByRole('button', { name: 'Settings' }).click();
    await expect(app.sheet().getByRole('group', { name: 'Stars are spent' })).toHaveCount(0);
    return;
  }
  await page.getByRole('button', { name: 'Settings' }).click();
  const setting = app.sheet().getByRole('group', { name: 'Stars are spent' });
  await expect(setting.getByRole('button', { name: 'By each child' })).toHaveAttribute('aria-pressed', 'true');
  await setting.getByRole('button', { name: 'By the household' }).click();
  await press(app, 'Close');
  await app.openList('Tasks');
  await row(app).click();
  await expect(app.sheet()).toContainText('Family stars: 420');
  await expect(app.sheet()).not.toContainText('Saved');
  await press(app, 'Spend stars');
  await app.sheet().getByLabel('Stars', { exact: true }).fill('60');
  await app.sheet().getByLabel('What for?').fill('Movie theater');
  await app.sheet().getByRole('button', { name: 'Spend 60 stars' }).click();
  await expect(app.sheet()).toContainText('Family stars: 360');
  await expect(app.sheet()).toContainText('60 stars · Family');
  await press(app, 'Close');
  // Back to each child: every child paid 20.
  await page.getByRole('navigation', { name: 'Sections' }).getByRole('button', { name: 'Calendar' }).click();
  await page.getByRole('button', { name: 'Settings' }).click();
  await app.sheet().getByRole('group', { name: 'Stars are spent' }).getByRole('button', { name: 'By each child' }).click();
  await press(app, 'Close');
  await app.openList('Tasks');
  await row(app).click();
  await expect(app.sheet()).toContainText('Saved: 120');
});

test('the wall shows the family balance and only the week of each child when the household spends', async ({ app }) => {
  await app.open('&kids&household');
  if (!app.isWall) return;
  await expect(card(app).getByRole('listitem').first()).toHaveAccessibleName('Alex: 3 this week');
  await expect(card(app).getByRole('listitem').last()).toHaveAccessibleName('Family stars: 420');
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
  await expect(row(app)).toContainText('6 stars');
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

const column = (app: App, name: string) => app.page.locator('.chore-board').getByRole('group', { name });

test('all chores of a chore time give the child a bonus once, and an opened chore takes it back', async ({ app, page }) => {
  await app.open('&choretime');
  await app.openList('Tasks');
  await column(app, 'Alex').getByRole('checkbox', { name: /dishwasher/ }).click();
  await expect(column(app, 'Alex')).toContainText('1 of 2');
  await column(app, 'Alex').getByRole('checkbox', { name: /Tidy your room/ }).click();
  await expect(column(app, 'Alex')).toContainText('All done · +3 stars');
  // 3 from before, 1 and 2 for the chores, 3 for the bonus.
  if (app.isWall) await expect(card(app).getByRole('listitem')).toHaveAccessibleName('Alex: 9 this week, 140 saved');
  await column(app, 'Alex').getByRole('checkbox', { name: /dishwasher/ }).click();
  await expect(column(app, 'Alex')).toContainText('1 of 2');
  if (app.isWall) await expect(card(app).getByRole('listitem')).toHaveAccessibleName('Alex: 5 this week, 140 saved');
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
  await expect(card(app).getByRole('listitem').nth(1)).toHaveAccessibleName('Kim: 6 this week, 140 saved');
  // A tap on a card opens the stars of that child. The wall can look, and change nothing.
  await card(app).getByRole('button', { name: /Kim/ }).click();
  await expect(app.sheet()).toHaveAccessibleName('Kim: stars');
  await expect(app.sheet()).toContainText('This week: 6');
  await expect(app.sheet().getByRole('button')).toHaveText(['Close']);
  await app.sheet().getByRole('button', { name: 'Close' }).click();
  for (const list of ['Tasks', 'Groceries', 'Notes'] as const) {
    await app.openList(list);
    await expect(card(app)).toBeVisible();
  }
  await page.getByRole('button', { name: 'Hide sidebar' }).click();
  await expect(page.locator('.sidebar')).toHaveCount(0);
  await expect(card(app).getByRole('listitem').last()).toHaveAccessibleName('Lee: 2 this week, 140 saved');
  await expect(card(app).getByRole('listitem').last()).toContainText('2');
  // Next to the title they are medals, with nothing to tap.
  await expect(card(app).getByRole('button')).toHaveCount(0);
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
  await expect(app.sheet()).toContainText('This week: 7');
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

test('a star flies to the number of the child when a chore gives stars, and nothing moves with less motion', async ({ app, page }) => {
  await start(app);
  await box(app, 'Alex', 'library').click();
  await expect(page.locator('.flying-star')).toHaveCount(1);
  await page.clock.runFor(1000);
  await expect(page.locator('.flying-star')).toHaveCount(0);
  // A chore of an adult gives no stars.
  await box(app, 'Sam', 'gate').click();
  await expect(page.locator('.flying-star')).toHaveCount(0);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await box(app, 'Alex', 'library').click();
  await box(app, 'Alex', 'library').click();
  await expect(row(app)).toContainText('5 stars');
  await expect(page.locator('.flying-star')).toHaveCount(0);
});

// With &rewards the demo has three rewards. Alex saves for "Ice cream" (10) and has 140 saved, Kim for "Movie night" (200), the family for the water park (500).
const item = (app: App, name: string) => card(app).getByRole('listitem', { name: new RegExp(`^${name}`) });

test('a card says how far the reward is, and "Ready" when the saved stars reach the price', async ({ app, page }) => {
  await app.open('&rewards&kids');
  if (!app.isWall) return;
  await expect(item(app, 'Alex')).toHaveAccessibleName('Alex: 3 this week, 140 saved. Ready: Ice cream');
  await expect(item(app, 'Kim')).toHaveAccessibleName('Kim: 6 this week, 140 saved. 140 of 200 saved · Movie night');
  await expect(item(app, 'Lee')).toHaveAccessibleName('Lee: 2 this week, 140 saved');
  // The ring: the dark part is saved, the lighter part is this week. The words are short, and the name of the reward is in the star window.
  await expect(item(app, 'Kim').locator('.ring .solid')).toHaveAttribute('stroke-dasharray', '70 100');
  await expect(item(app, 'Kim').locator('.ring .light')).toHaveAttribute('stroke-dasharray', '3 100');
  await expect(item(app, 'Kim')).toContainText('6 this week60 to go');
  await expect(item(app, 'Alex')).toContainText('3 this weekReady');
  await expect(item(app, 'Lee').locator('.ring.none')).toHaveCount(1);
  await expect(item(app, 'Lee')).toContainText('2 this week140 saved');
  // The cards stay in one row, and the long name of a reward is cut.
  const tops = await card(app).getByRole('listitem').evaluateAll((all) => all.map((li) => Math.round(li.getBoundingClientRect().top)));
  expect(new Set(tops).size).toBe(1);
  expect(await page.locator('.today-part').evaluate((part) => part.scrollHeight - part.clientHeight)).toBe(0);
});

test('a parent adds a reward, saves for it and gives it, and a removed one gives the stars back', async ({ app }) => {
  await start(app);
  await row(app).click();
  if (app.isWall) {
    // The wall shows no reward list while there is none, and never a form.
    await expect(app.sheet()).not.toContainText('Rewards');
    await expect(app.sheet().getByRole('button')).toHaveText(['Close']);
    return;
  }
  await expect(app.sheet()).toContainText('Add a reward to save for.');
  await press(app, '+ Add reward');
  await expect(app.sheet().getByRole('button', { name: 'Save reward' })).toBeDisabled();
  await app.sheet().getByLabel('Reward', { exact: true }).fill('Ice cream');
  await app.sheet().getByLabel('Stars', { exact: true }).fill('10');
  await press(app, 'Save reward');
  await expect(app.sheet().getByRole('button', { name: 'Give reward: Ice cream' })).toHaveCount(0);
  await press(app, 'Save for this: Ice cream');
  await expect(app.sheet()).toContainText('10 stars · Saving for this');
  await press(app, 'Give reward: Ice cream');
  await expect(app.sheet()).toContainText('Saved: 130');
  await expect(app.sheet()).toContainText('Rewards given');
  await expect(app.sheet()).not.toContainText('Saving for this');
  await press(app, 'Remove Ice cream');
  await expect(app.sheet()).toContainText('Saved: 140');
  // A changed price, and a reward that is too far is not given.
  await press(app, 'Change Ice cream');
  await app.sheet().getByLabel('Stars', { exact: true }).fill('150');
  await press(app, 'Save reward');
  await press(app, 'Save for this: Ice cream');
  await expect(app.sheet()).toContainText('150 stars · Saving for this');
  await expect(app.sheet().getByRole('button', { name: /Give reward/ })).toHaveCount(0);
});

test('a child picks a reward on the wall and can spend nothing, and a removed reward leaves the card', async ({ app, page }) => {
  await app.open('&rewards');
  await app.openList('Tasks');
  await row(app).click();
  if (app.isWall) {
    await expect(app.sheet().getByRole('button')).toHaveText(['Close', 'Save for this', 'Save for this']);
    await press(app, 'Save for this: Movie night');
    await expect(app.sheet()).toContainText('200 stars · Saving for this');
    await press(app, 'Close');
    await expect(item(app, 'Alex')).toHaveAccessibleName('Alex: 3 this week, 140 saved. 140 of 200 saved · Movie night');
    return;
  }
  await press(app, 'Change Ice cream');
  await press(app, 'Remove reward');
  await expect(app.sheet()).not.toContainText('Ice cream');
  await expect(app.sheet()).not.toContainText('Saving for this');
  await expect(page.locator('.star-cards .ring:not(.none)')).toHaveCount(0);
});

test('the family saves for one reward, and only a parent picks it', async ({ app }) => {
  await app.open('&rewards&kids&household');
  if (app.isWall) await expect(item(app, 'Family')).toHaveAccessibleName('Family stars: 420. 420 of 500 saved · A day at the water park with the whole family');
  await app.openList('Tasks');
  await row(app).click();
  await expect(app.sheet()).toContainText('500 stars · Saving for this');
  if (app.isWall) return expect(app.sheet().getByRole('button')).toHaveText(['Close']);
  await press(app, 'Save for this: Ice cream');
  await press(app, 'Give reward: Ice cream');
  await expect(app.sheet()).toContainText('Family stars: 410');
});

// A computer window can have any size, and the sidebar is then much narrower than on the wall. No word is cut, and the sidebar never scrolls sideways.
for (const options of ['&rewards', '&rewards&kids', '&rewards&kids&household', '&rewards&kids&five', '&rewards&kids&five&household']) test(`the medals fit a window of any size (${options})`, async ({ app, page }) => {
  const sizes = app.isWall ? [[3440, 1440]] : [[1000, 700], [1280, 800], [1600, 1000], [1920, 1080], [2560, 1300], [820, 1000], [375, 667]];
  for (const { width, height } of sizes.map(([width = 0, height = 0]) => ({ width, height }))) {
    await page.setViewportSize({ width, height });
    await page.goto(`/?demo&coming${app.isWall ? '&wall' : ''}${options}`);
    await expect(card(app).getByRole('listitem').first()).toBeVisible();
    const faults = await page.locator('.star-cards .star-card').evaluateAll((cards) => cards.flatMap((one) => {
      const edge = one.getBoundingClientRect();
      return [one, ...one.querySelectorAll<HTMLElement>('*')].flatMap((part) => {
        const box = part.getBoundingClientRect();
        const name = String(part.getAttribute('class') ?? part.tagName);
        return [
          ...(box.width > 0 && (box.left < edge.left - 1 || box.right > edge.right + 1 || box.top < edge.top - 1 || box.bottom > edge.bottom + 1) ? [`outside: ${name}`] : []),
          ...(getComputedStyle(part).textOverflow === 'ellipsis' || part.scrollWidth > part.clientWidth + 1 ? [`cut: ${name}`] : []),
        ];
      });
    }));
    expect.soft(faults, `${width} x ${height}`).toEqual([]);
    expect.soft(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${width} wide`).toBe(0);
    const part = page.locator('.today-part');
    if (await part.count()) expect.soft(await part.evaluate((el) => { el.scrollLeft = 50; return el.scrollLeft + el.scrollWidth - el.clientWidth; }), `sideways at ${width}`).toBe(0);
  }
});

test('a medal has a star for each task of the child today, and a done task fills one', async ({ app, page }) => {
  await app.open();
  if (!app.isWall) return;
  const stars = card(app).getByRole('listitem').locator('.today i');
  await expect(stars).toHaveCount(3);
  await expect(card(app).locator('.today .got')).toHaveCount(0);
  await expect(card(app).getByRole('button')).toHaveAccessibleName('Alex: 0 of 3 today. Show the stars');
  await app.openList('Tasks');
  await box(app, 'Alex', 'library').click();
  await expect(card(app).locator('.today .got')).toHaveCount(1);
  await expect(card(app).getByRole('button')).toHaveAccessibleName('Alex: 1 of 3 today. Show the stars');
  // A skipped day has no stars of today.
  await page.clock.runFor(1000);
});
