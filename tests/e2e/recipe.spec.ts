import AxeBuilder from '@axe-core/playwright';
import { expect, test, type App } from './app';

// The demo has a checked recipe of 6 steps for Tacos, which is tonight. Its reader needs 1.5 seconds and never costs money.
const button = (app: App, name: string | RegExp) => app.page.getByRole('button', { name, exact: true });
const inSheet = (app: App, name: string) => app.sheet().last().getByRole('button', { name, exact: true });
const tonight = (app: App) => app.page.locator('.sidebar .dinner-line').click();
const cook = async (app: App) => {
  await app.open();
  await tonight(app);
  await button(app, 'Cook').click();
};
const step = (app: App, n: number) => app.page.getByRole('region', { name: 'Steps' }).getByRole('listitem').nth(n - 1);
const strip = (app: App) => app.page.getByRole('group', { name: 'Timers' }).getByRole('button');
const meal = async (app: App, name: string, link?: string) => {
  await app.open();
  await app.page.getByRole('navigation', { name: 'Sections' }).getByRole('button', { name: 'Dinner', exact: true }).click();
  await button(app, 'All meals').click();
  await inSheet(app, name).click();
  if (link !== undefined) await app.sheet().last().getByLabel('Recipe link').fill(link);
};
const read = async (app: App) => {
  await inSheet(app, 'Get recipe').click();
  await expect(app.sheet().last().getByRole('status')).toContainText('Reading the recipe');
  await app.page.clock.runFor(2000);
};
const axe = async (app: App) => {
  const { violations } = await new AxeBuilder({ page: app.page }).analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes[0]?.html}`)).toEqual([]);
};

test('all steps are in one list, and the ticks start again the next time', async ({ app, page }) => {
  await cook(app);
  await axe(app);
  const list = page.getByRole('region', { name: 'Ingredients' });
  await expect(list.getByRole('checkbox')).toHaveCount(8);
  await list.getByRole('checkbox', { name: '1 pound ground beef' }).click();
  await expect(list.getByRole('checkbox', { name: '1 pound ground beef' })).toBeChecked();
  await expect(page.getByRole('region', { name: 'Steps' }).getByRole('listitem')).toHaveCount(6);
  await expect(button(app, /^(Next|Back)$/)).toHaveCount(0);
  await step(app, 6).scrollIntoViewIfNeeded();
  await expect(step(app, 6)).toBeInViewport({ ratio: 1 });
  await expect(button(app, 'Close')).toBeInViewport();
  await button(app, 'Close').click();
  await expect(page.locator('.month')).toBeVisible();
  await tonight(app);
  await button(app, 'Cook').click();
  await expect(list.getByRole('checkbox', { checked: true })).toHaveCount(0);
});

test('each step has its own timer, and they run at the same time', async ({ app, page }) => {
  await cook(app);
  await step(app, 2).getByRole('button', { name: 'Start 8 min timer' }).click();
  await page.clock.runFor(60_000);
  await step(app, 4).getByRole('button', { name: 'Start 20 min timer' }).click();
  await expect(step(app, 2)).toContainText(/7:00|6:5\d/);
  await expect(step(app, 4)).toContainText(/20:00|19:5\d/);
  await expect(step(app, 2).locator('.timer-face')).toBeVisible();
  await expect(strip(app)).toHaveCount(2);
  await expect(strip(app).last()).toContainText('Tacos, step 4');
  await axe(app);
  // The last step can be scrolled above the bar with the timers.
  await step(app, 6).scrollIntoViewIfNeeded();
  await step(app, 6).click({ trial: true });

  // The controls change only the timer that was tapped.
  await step(app, 4).getByRole('button').click();
  await expect(app.sheet()).toContainText('Tacos, step 4');
  await axe(app);
  await app.sheet().getByRole('button', { name: 'Pause' }).click();
  await app.sheet().getByRole('button', { name: 'Make small' }).click();
  await page.clock.runFor(60_000);
  await expect(step(app, 4)).toContainText('Paused');
  await expect(step(app, 4)).toContainText(/20:00|19:5\d/);
  await expect(step(app, 2)).toContainText(/6:00|5:5\d/);
  await page.reload();
  await expect(step(app, 2)).toContainText(/6:00|5:5\d/);
  await expect(step(app, 4)).toContainText('Paused');
  await step(app, 4).getByRole('button').click();
  await app.sheet().getByRole('button', { name: 'Stop' }).click();
  await expect(step(app, 4).getByRole('button')).toHaveText('Start 20 min timer');
  await expect(strip(app)).toHaveCount(1);
});

test('two timers that end together both call, and a missed one still shows at its step', async ({ app, page }) => {
  await cook(app);
  await step(app, 2).getByRole('button').click();
  await page.clock.runFor(7 * 60_000 + 10_000);
  await step(app, 3).getByRole('button', { name: 'Start 1 min timer' }).click();
  const up = page.getByRole('dialog', { name: 'Time is up' });
  await page.clock.runFor(51_000);
  await expect(up).toContainText('Tacos, step 2');
  await page.clock.runFor(12_000);
  await up.click();
  await expect(up).toContainText('Tacos, step 3');
  await expect(step(app, 2).getByRole('button')).toHaveText('Start 8 min timer');
  // Nobody touches this one.
  await page.clock.runFor(61_000);
  await expect(up).toHaveCount(0);
  await expect(step(app, 3)).toContainText('Time is up');
  await expect(strip(app)).toHaveCount(0);
  await axe(app);
  await step(app, 3).getByRole('button', { name: 'Clear' }).click();
  await expect(step(app, 3).getByRole('button')).toHaveText('Start 1 min timer');
});

test('the recipe stays for a reload and for a long wait', async ({ app, page }) => {
  await cook(app);
  await page.getByRole('checkbox').first().click();
  await page.reload();
  await expect(page.getByRole('checkbox').first()).toBeChecked();
  await page.clock.runFor(30 * 60_000);
  await expect(page.locator('.cook')).toBeVisible();
  if (app.isWall) {
    await page.clock.runFor(31 * 60_000);
    await expect(page.locator('.month')).toBeVisible();
    return;
  }
  await page.clock.setSystemTime(new Date('2027-01-13T13:00:00-08:00'));
  await page.reload();
  await expect(page.locator('.month')).toBeVisible();
});

test('another place ends the cooking', async ({ app, page }) => {
  await cook(app);
  if (app.isWall) await page.getByRole('navigation', { name: 'Sections' }).getByRole('button', { name: 'Notes' }).click();
  else await button(app, 'Close').click();
  await expect(page.locator('.cook')).toHaveCount(0);
  await page.reload();
  await expect(page.locator('.month')).toBeVisible();
});

test('a reading is checked, corrected and saved, and only then can someone cook', async ({ app, page }) => {
  await meal(app, 'Chicken and rice');
  // The wall never gets or changes a recipe.
  if (app.isWall) return expect(button(app, /recipe/i)).toHaveCount(0);
  await inSheet(app, 'Get recipe').click();
  await inSheet(app, 'Close').click();
  await expect(inSheet(app, 'Reading the recipe')).toBeVisible();
  await page.clock.runFor(2000);
  await inSheet(app, 'Check recipe').click();
  const sheet = app.sheet().last();
  await expect(sheet.getByText('Check this')).toHaveCount(1);
  await axe(app);
  await sheet.getByLabel('Ingredient 2', { exact: true }).fill('2 cups long-grain rice');
  await expect(sheet.getByText('Check this')).toHaveCount(0);
  await expect(sheet.getByText('Before: 3 cups long-grain rice')).toBeVisible();
  await inSheet(app, 'Remove ingredient 4').click();
  await inSheet(app, 'Add step').click();
  await sheet.getByLabel('Step 4', { exact: true }).fill('Say thank you.');
  await sheet.getByLabel('Timer for step 4').fill('90');
  await inSheet(app, 'Save recipe').click();
  await expect(inSheet(app, 'Change recipe')).toBeVisible();
  await inSheet(app, 'Close').click();
  await inSheet(app, 'Close').click();

  await page.getByRole('region', { name: 'Dinners' }).getByRole('button', { name: 'Today' }).click();
  await inSheet(app, 'Chicken and rice').click();
  await page.getByRole('region', { name: 'Dinners' }).getByRole('button', { name: 'Today' }).click();
  await button(app, 'Cook').click();
  await expect(page.getByRole('checkbox')).toHaveText(['6 bone-in chicken thighs', '2 cups long-grain rice', '2 tablespoons olive oil']);
  await step(app, 4).getByRole('button', { name: 'Start 90 min timer' }).click();
  await expect(step(app, 4)).toContainText('1:30:00');
});

test('a recipe that nobody checked cannot be cooked, and Discard keeps the old one', async ({ app, page }) => {
  if (app.isWall) return;
  await meal(app, 'Tacos');
  await inSheet(app, 'Get recipe again').click();
  await page.clock.runFor(2000);
  await expect(app.sheet().last().getByLabel('Ingredient 1', { exact: true })).toHaveValue('6 bone-in chicken thighs');
  await inSheet(app, 'Discard').click();
  await inSheet(app, 'Change recipe').click();
  await expect(app.sheet().last().getByLabel('Ingredient 1', { exact: true })).toHaveValue('1 pound ground beef');
  await inSheet(app, 'Close').click();
  await inSheet(app, 'Close').click();
  await inSheet(app, 'Chicken and rice').click();
  await read(app);
  for (let i = 0; i < 3; i++) await inSheet(app, 'Close').click();
  await page.getByRole('region', { name: 'Dinners' }).getByRole('button', { name: 'Today' }).click();
  await inSheet(app, 'Chicken and rice').click();
  await page.getByRole('region', { name: 'Dinners' }).getByRole('button', { name: 'Today' }).click();
  await expect(inSheet(app, 'Check recipe')).toBeVisible();
  await expect(inSheet(app, 'Cook')).toHaveCount(0);
});

test('a page that cannot be read: the pasted text works, and stays after an error', async ({ app, page }) => {
  if (app.isWall) return;
  // The link was typed a moment ago. "Get recipe" saves it first.
  await meal(app, 'Pizza', 'example.com/blocked');
  await read(app);
  const sheet = app.sheet().last();
  await expect(sheet.getByRole('alert')).toHaveText('This page cannot be read.');
  await axe(app);
  await sheet.getByLabel('Paste the recipe here').fill('nothing to eat');
  await inSheet(app, 'Read this text').click();
  await page.clock.runFor(2000);
  await expect(sheet.getByRole('alert')).toHaveText('No recipe found in this text.');
  await expect(sheet.getByLabel('Paste the recipe here')).toHaveValue('nothing to eat');
  await sheet.getByLabel('Paste the recipe here').fill('6 chicken thighs');
  await inSheet(app, 'Read this text').click();
  await page.clock.runFor(2000);
  await inSheet(app, 'Save recipe').click();
  await expect(app.sheet().last().getByLabel('Recipe link')).toHaveValue('https://example.com/blocked');
  await expect(inSheet(app, 'Change recipe')).toBeVisible();
});

test('the daily limit says so, and a meal with no link starts with pasted text', async ({ app }) => {
  if (app.isWall) return;
  await meal(app, 'Pizza', 'example.com/limit');
  await inSheet(app, 'Get recipe').click();
  await expect(app.sheet().last().getByRole('alert')).toContainText('enough for today');
  await inSheet(app, 'Close').click();
  await app.sheet().last().getByLabel('Recipe link').fill('');
  await inSheet(app, 'Get recipe').click();
  await expect(app.sheet().last().getByLabel('Paste the recipe here')).toBeVisible();
});

test('with no connection a person can cook, and cannot get a recipe', async ({ app, context }) => {
  await app.open();
  await context.setOffline(true);
  await tonight(app);
  await inSheet(app, 'Chicken and rice').click();
  await tonight(app);
  if (!app.isWall) await expect(inSheet(app, 'Get recipe')).toBeDisabled();
  await inSheet(app, 'Tacos').click();
  await tonight(app);
  await button(app, 'Cook').click();
  await expect(step(app, 2)).toContainText('1 pound ground beef');
});

const dinners = (app: App) => app.page.getByRole('region', { name: 'Dinners' });
const paste = async (app: App, text: string) => {
  await app.open();
  await app.page.getByRole('navigation', { name: 'Sections' }).getByRole('button', { name: 'Dinner', exact: true }).click();
  await dinners(app).getByRole('button', { name: 'Thu, Jan 14' }).click();
  await app.sheet().getByLabel('What is for dinner?').fill(text);
  await inSheet(app, 'Add').click();
};

test('a pasted link becomes a dinner with a name and a recipe, with no other tap', async ({ app, page }) => {
  // Long links were cut at 60 characters before.
  await paste(app, `https://example.com/recipes/2024/easy-pho-recipe/?from=${'x'.repeat(80)}`);
  const day = dinners(app).getByRole('button', { name: 'Thu, Jan 14' });
  await expect(day).toContainText('Easy pho');
  if (app.isWall) return expect(day).not.toContainText('Reading');
  await expect(day).toContainText('Reading the recipe');
  await axe(app);
  await page.clock.runFor(2000);
  await expect(day).toHaveText(/Chicken pho$/);
  await day.click();
  await button(app, 'Cook').click();
  await expect(page.getByText('From example.com. Not checked')).toBeVisible();
});

test('a pasted link that needs a person says so, and keeps a name that came with it', async ({ app, page }) => {
  if (app.isWall) return;
  await paste(app, 'Sunday roast https://example.com/roast');
  await page.clock.runFor(2000);
  const day = dinners(app).getByRole('button', { name: 'Thu, Jan 14' });
  await expect(day).toContainText('Sunday roastCheck the recipe');
  await day.click();
  await app.sheet().getByLabel('What is for dinner?').fill('https://example.com/blocked');
  await inSheet(app, 'Add').click();
  await page.clock.runFor(2000);
  await expect(day).toContainText('BlockedRecipe not read');
});

test('Save on a meal reads its link, also one that was saved before', async ({ app, page }) => {
  if (app.isWall) return;
  await meal(app, 'Pizza', 'https://example.com/pho');
  await inSheet(app, 'Save').click();
  await expect(inSheet(app, 'Pizza (reading the recipe)')).toBeVisible();
  await page.clock.runFor(2000);
  // A person gave this name, so it stays.
  await inSheet(app, 'Pizza').click();
  await expect(inSheet(app, 'Change recipe')).toBeVisible();
  await inSheet(app, 'Close').click();
  await inSheet(app, 'Chicken and rice').click();
  await inSheet(app, 'Save').click();
  await page.clock.runFor(2000);
  await expect(inSheet(app, 'Chicken and rice (check the recipe)')).toBeVisible();
});
