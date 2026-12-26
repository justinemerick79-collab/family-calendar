import { expect, test, type App } from './app';

const settings = async (app: App) => app.page.getByRole('button', { name: 'Settings' }).click();
const family = (app: App) => app.page.getByRole('group', { name: 'Family' });
const who = (app: App) => app.sheet().getByRole('group', { name: 'Who' });
const today = (app: App, title: RegExp) => app.page.locator('.sidebar .chip').filter({ hasText: title });
const letters = (app: App, title: RegExp) => today(app, title).locator('.badge');
const add = async (app: App, title: string, people: string[] = []) => {
  await app.page.getByRole('button', { name: '+ Add' }).click();
  await app.sheet().getByLabel('Title').fill(title);
  for (const name of people) await who(app).getByRole('button', { name }).click();
};
const save = async (app: App) => {
  await app.sheet().getByRole('button', { name: 'Save' }).click();
  await expect(app.sheet()).toBeHidden();
};

test('a new person can be chosen, and equal first letters get two', async ({ app, page }) => {
  await app.open();
  await settings(app);
  await family(app).getByRole('button', { name: 'Add person' }).click();
  const person = page.getByRole('dialog', { name: 'Add person' });
  await person.getByLabel('Name').fill('Anna');
  await person.getByRole('button', { name: 'Save' }).click();
  await expect(family(app).locator('.badge')).toHaveText(['S', 'Al', 'An']);
  await page.getByRole('dialog', { name: 'Settings' }).getByRole('button', { name: 'Close' }).click();
  await add(app, 'Recital', ['Anna']);
  await save(app);
  await expect(letters(app, /Recital/)).toHaveText(['An']);
});

test('an event is for the whole family until someone is chosen', async ({ app }) => {
  await app.open();
  await add(app, 'Pizza');
  await expect(who(app).getByRole('button', { name: 'Whole family' })).toHaveAttribute('aria-pressed', 'true');
  await save(app);
  await expect(today(app, /Pizza/)).toBeVisible();
  await expect(letters(app, /Pizza/)).toHaveCount(0);
});

test('two people show as two badges and two names, and can go back to the whole family', async ({ app }) => {
  await app.open();
  await add(app, 'Skating', ['Alex', 'Sam']);
  await expect(who(app).getByRole('button', { name: 'Use Whole family instead?' })).toBeVisible();
  await expect(who(app).getByRole('button', { name: 'Whole family', exact: true })).toHaveAttribute('aria-pressed', 'false');
  await save(app);
  await expect(letters(app, /Skating/)).toHaveText(['S', 'A']);
  await today(app, /Skating/).click();
  await expect(app.sheet().locator('.names')).toHaveText(/Sam.*Alex/);
  await app.sheet().getByRole('button', { name: 'Edit' }).click();
  await who(app).getByRole('button', { name: 'Whole family', exact: true }).click();
  await save(app);
  await expect(letters(app, /Skating/)).toHaveCount(0);
});

test('one date of a series can be for a different person', async ({ app, page }) => {
  await app.open();
  await page.getByRole('button', { name: 'Week', exact: true }).click();
  const practice = page.locator('.week .chip').filter({ hasText: 'Soccer practice' });
  await practice.click();
  await app.sheet().getByRole('button', { name: 'Edit' }).click();
  await app.sheet().getByRole('button', { name: 'Just this one' }).click();
  await who(app).getByRole('button', { name: 'Alex' }).click();
  await who(app).getByRole('button', { name: 'Sam' }).click();
  await save(app);
  await expect(practice.locator('.badge')).toHaveText(['S']);
  await practice.click();
  await app.sheet().getByRole('button', { name: 'Edit' }).click();
  await app.sheet().getByRole('button', { name: 'Whole series' }).click();
  await expect(who(app).getByRole('button', { name: 'Alex' })).toHaveAttribute('aria-pressed', 'true');
  await app.sheet().getByRole('button', { name: 'Close' }).click();
  await page.getByRole('button', { name: 'Next week', exact: true }).click();
  await expect(practice.locator('.badge')).toHaveText(['A']);
});

test('a removed person stays on old events, is not offered, and can come back', async ({ app, page }) => {
  await app.open();
  await settings(app);
  await family(app).getByRole('button', { name: 'Alex' }).click();
  const person = page.getByRole('dialog', { name: 'Alex' });
  await person.getByRole('button', { name: 'Remove person' }).click();
  await person.getByRole('button', { name: 'Yes, remove' }).click();
  await expect(family(app).getByRole('button', { name: 'Alex' })).toHaveCount(0);
  await page.getByRole('dialog', { name: 'Settings' }).getByRole('button', { name: 'Close' }).click();
  await expect(letters(app, /Dentist/)).toHaveText(['S', 'A']);
  await page.getByRole('button', { name: '+ Add' }).click();
  await expect(who(app).getByRole('button', { name: 'Sam' })).toBeVisible();
  await expect(who(app).getByRole('button', { name: 'Alex' })).toHaveCount(0);
  await app.sheet().getByRole('button', { name: 'Close' }).click();
  await settings(app);
  await family(app).getByRole('button', { name: 'Show removed' }).click();
  await family(app).getByRole('button', { name: 'Alex' }).click();
  await person.getByRole('button', { name: 'Bring back' }).click();
  await expect(family(app).getByRole('button', { name: /removed/ })).toHaveCount(0);
});

test('badge letters are clear on every badge color', async ({ app, page }) => {
  await app.open();
  const lowest = await page.evaluate(() => {
    const style = getComputedStyle(document.documentElement);
    return Math.min(...Array.from({ length: 8 }, (_, i) => {
      const hex = style.getPropertyValue(`--person-${i + 1}`).trim();
      const [r, g, b] = [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
      return 1.05 / (0.2126 * r! + 0.7152 * g! + 0.0722 * b! + 0.05);
    }));
  });
  expect(lowest).toBeGreaterThanOrEqual(4.5);
});

test('a badge does not push the title out of a narrow month cell', async ({ app, page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await app.open();
  const line = page.locator('.month .chip').filter({ hasText: 'Soccer practice' }).first().locator('.line');
  const cut = () => line.locator('.what').evaluate((el) => el.scrollHeight > el.clientHeight + 2 || el.scrollWidth > el.clientWidth + 1);
  expect(await cut()).toBe(false);
  await page.setViewportSize({ width: 3440, height: 1440 });
  expect(await cut()).toBe(false);
});

test('Escape closes only the dialog on top', async ({ app, page }) => {
  await app.open();
  await settings(app);
  await family(app).getByRole('button', { name: 'Add person' }).click();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog', { name: 'Add person' })).toHaveCount(0);
  await expect(page.getByRole('dialog', { name: 'Settings' })).toBeVisible();
});
