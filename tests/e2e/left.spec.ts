import { expect, test, type App } from './app';

const MINUTE = 60_000;
/** Nobody touches the screen. The jump is fast, and the last seconds run as usual. */
const wait = async (app: App, minutes: number) => {
  await app.page.clock.fastForward(minutes * MINUTE - 12_000);
  await app.page.clock.runFor(12_000);
};
const press = (app: App, name: string) => app.page.getByRole('button', { name, exact: true }).filter({ visible: true }).first().click();
const event = (app: App) => app.page.locator('.month .chip').filter({ hasText: 'Dentist' }).first();

test('the wall closes a window that nobody touches for 5 minutes, and a phone does not', async ({ app }) => {
  await app.open();
  await press(app, 'Settings');
  await wait(app, 4);
  await expect(app.sheet()).toBeVisible();
  // A touch starts the 5 minutes again.
  await app.sheet().getByRole('heading', { name: 'Settings' }).click();
  await wait(app, 4);
  await expect(app.sheet()).toBeVisible();
  await wait(app, 1.4);
  await expect(app.sheet()).toHaveCount(app.isWall ? 0 : 1);
});

test('an event, an empty form and a form with no changes close, and so does the keyboard', async ({ app, page }) => {
  if (!app.isWall) return;
  await app.open();
  await event(app).click();
  await wait(app, 5.4);
  await expect(app.sheet()).toHaveCount(0);

  await press(app, '+ Add');
  await app.sheet().getByRole('textbox', { name: 'Title' }).click();
  await expect(page.getByRole('group', { name: 'Keyboard' })).toBeVisible();
  await wait(app, 5.4);
  await expect(app.sheet()).toHaveCount(0);
  await expect(page.getByRole('group', { name: 'Keyboard' })).toHaveCount(0);

  await event(app).click();
  await press(app, 'Edit');
  await expect(app.sheet()).toHaveAccessibleName('Edit event');
  await wait(app, 5.4);
  await expect(app.sheet()).toHaveCount(0);
  // The calendar can be used again.
  await event(app).click();
  await expect(app.sheet()).toBeVisible();
});

test('a question before a delete closes, with the window below it, and nothing is deleted', async ({ app }) => {
  if (!app.isWall) return;
  await app.open();
  await event(app).click();
  await press(app, 'Delete');
  await wait(app, 5.4);
  await expect(app.sheet()).toHaveCount(0);
  await expect(event(app)).toBeVisible();
});

test('a form with a change stays open, also when no words were typed', async ({ app }) => {
  if (!app.isWall) return;
  await app.open();
  await press(app, '+ Add');
  await app.sheet().getByRole('textbox', { name: 'Title' }).fill('Piano');
  await wait(app, 12);
  await expect(app.sheet().getByRole('textbox', { name: 'Title' })).toHaveValue('Piano');
  // Taken back, so there is nothing to lose.
  await app.sheet().getByRole('textbox', { name: 'Title' }).fill('');
  await wait(app, 5.4);
  await expect(app.sheet()).toHaveCount(0);

  await press(app, '+ Add');
  await app.sheet().getByRole('switch', { name: /All day/ }).click();
  await wait(app, 12);
  await expect(app.sheet()).toBeVisible();
});

test('a half-typed name in Settings, or in a window above it, keeps both open', async ({ app }) => {
  if (!app.isWall) return;
  await app.open();
  await press(app, 'Settings');
  await press(app, '+ Add person');
  await app.sheet().last().getByRole('textbox', { name: 'Name' }).fill('Al');
  await wait(app, 12);
  await expect(app.sheet()).toHaveCount(2);
  await app.sheet().last().getByRole('button', { name: 'Close' }).click();
  await app.sheet().getByRole('textbox', { name: 'Town or ZIP code' }).fill('Spring');
  await wait(app, 12);
  await expect(app.sheet()).toHaveCount(1);
  const category = app.sheet().getByRole('textbox', { name: 'Gray category' });
  await category.fill('Pets');
  await category.fill('');
  // Choices that are saved at once are not a change to lose.
  await app.sheet().getByRole('textbox', { name: 'Town or ZIP code' }).fill('');
  await app.sheet().getByRole('group', { name: 'Seasonal look' }).getByRole('button', { name: 'Off' }).click();
  await wait(app, 5.4);
  await expect(app.sheet()).toHaveCount(0);
});

test('an open dinner stays much longer than 5 minutes', async ({ app, page }) => {
  if (!app.isWall) return;
  await app.open();
  await page.getByRole('navigation', { name: 'Sections' }).getByRole('button', { name: 'Dinner' }).click();
  await page.locator('.board').getByRole('button', { name: /Today/ }).click();
  await expect(app.sheet()).toBeVisible();
  await expect(app.sheet().getByRole('button', { name: 'Remove dinner' })).toBeVisible();
  await wait(app, 12);
  await expect(app.sheet()).toBeVisible();
});

test('a window waits while "Time is up" is above it, and closes after that', async ({ app, page }) => {
  if (!app.isWall) return;
  await app.open();
  await press(app, 'Timer');
  await page.getByRole('button', { name: 'Start 5 minutes' }).click();
  await press(app, 'Settings');
  await wait(app, 5.4);
  await expect(page.getByRole('dialog', { name: 'Time is up' })).toBeVisible();
  await expect(page.locator('.sheet')).toHaveCount(1);
  await wait(app, 1);
  await expect(app.sheet()).toHaveCount(0);
});
