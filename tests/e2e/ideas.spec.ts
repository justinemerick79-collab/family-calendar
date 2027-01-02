import AxeBuilder from '@axe-core/playwright';
import { expect, test, type App } from './app';

// The demo has a made-up Claude that needs 1.5 seconds and never costs money. A phone or laptop asks; the wall only cooks.
const inSheet = (app: App, name: string | RegExp) => app.sheet().last().getByRole('button', { name, exact: true });
const alert = (app: App) => app.sheet().last().getByRole('alert');
const ideas = (app: App) => app.sheet().last().getByRole('list', { name: 'Ideas' }).getByRole('listitem');
const facts = (app: App) => app.sheet().last().getByRole('list', { name: 'About this recipe' }).getByRole('listitem');
const bank = async (app: App, options = '') => {
  await app.open(options);
  await app.page.getByRole('navigation', { name: 'Sections' }).getByRole('button', { name: 'Meals', exact: true }).click();
  await app.page.getByRole('button', { name: 'Recipes', exact: true }).click();
};
const asking = async (app: App, options = '') => {
  await bank(app, options);
  await inSheet(app, 'Ideas from Claude').click();
};
const axe = async (app: App) => {
  const { violations } = await new AxeBuilder({ page: app.page }).analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes[0]?.html}`)).toEqual([]);
};

test('the wall does not ask Claude', async ({ app }) => {
  await bank(app);
  await expect(inSheet(app, 'Ideas from Claude')).toHaveCount(app.isWall ? 0 : 1);
});

test('a request gives four ideas, an idea gives a recipe, and only Save keeps it', async ({ app, page }) => {
  if (app.isWall) return;
  const calls: string[] = [];
  page.on('console', (m) => { if (m.text().startsWith('askIdeas')) calls.push(m.text()); });
  await asking(app);
  await axe(app);
  // Nothing goes to Claude before a person says what they want.
  await inSheet(app, 'Get ideas').click();
  await expect(alert(app)).toHaveText('Write what you want to cook, or choose a request.');
  await inSheet(app, 'Use what we have at home').click();
  await inSheet(app, 'Get ideas').click();
  await expect(alert(app)).toHaveText('Write what you have at home.');
  expect(calls).toEqual([]);
  await app.sheet().last().getByLabel(/^What we have at home/).fill('chicken, rice');
  await inSheet(app, 'Get ideas').click();
  await expect(app.sheet().last().getByRole('status')).toContainText('Claude looks for ideas.');
  await expect(inSheet(app, 'Get ideas')).toBeDisabled();
  await page.clock.runFor(2000);
  await expect(ideas(app)).toHaveCount(4);
  await expect(ideas(app).first()).toContainText('Lemon chicken and rice');
  await expect(ideas(app).first()).toContainText('25 min');
  await expect(ideas(app).nth(3)).toContainText('1 h 25 min');
  await expect(app.sheet().last().getByText('Use what we have at home. At home: chicken, rice')).toBeVisible();
  await axe(app);

  await app.sheet().last().getByLabel(/^Change the ideas/).fill('no fish');
  await inSheet(app, 'Get other ideas').click();
  await page.clock.runFor(2000);
  await expect(ideas(app).first()).toContainText('Veggie fried rice');
  await expect(ideas(app).first()).toContainText('no fish');
  await expect(app.sheet().last().getByLabel(/^Change the ideas/)).toHaveValue('');

  await ideas(app).nth(1).getByRole('button').click();
  await expect(app.sheet().last().getByRole('status')).toContainText('Claude writes the recipe for Baked ziti.');
  await page.clock.runFor(2000);
  await expect(app.sheet().last().getByRole('heading', { name: 'Baked ziti' })).toBeVisible();
  await expect(facts(app)).toHaveText(['Mains', 'Serves 4', 'Made by Claude. Not cooked yet']);
  const list = app.sheet().last().getByRole('region', { name: 'Ingredients' }).getByRole('listitem');
  await expect(list).toHaveCount(4);
  await expect(inSheet(app, 'Change recipe')).toBeDisabled();
  await axe(app);
  await app.sheet().last().getByLabel('Change it').fill('no rice');
  await inSheet(app, 'Change recipe').click();
  await page.clock.runFor(2000);
  await expect(list).toHaveText(['6 bone-in chicken thighs', '2 tablespoons olive oil', '1 lemon, cut into wedges']);
  expect(calls).toEqual(['askIdeas ideas', 'askIdeas ideas', 'askIdeas write', 'askIdeas change']);

  // The way back keeps the ideas, and costs nothing.
  await inSheet(app, 'Back to the ideas').click();
  await expect(ideas(app)).toHaveCount(4);
  await ideas(app).nth(1).getByRole('button').click();
  await page.clock.runFor(2000);
  await inSheet(app, 'Save recipe').click();
  // The saved recipe opens in the bank.
  await expect(app.sheet().last().getByRole('heading', { name: 'Baked ziti' })).toBeVisible();
  await expect(facts(app)).toHaveText(['Mains', 'Serves 4', 'Made by Claude. Not cooked yet']);
  await inSheet(app, 'We cooked it').click();
  await expect(facts(app)).toHaveText(['Mains', 'Serves 4', 'Made by Claude']);
  await expect(inSheet(app, 'We cooked it')).toHaveCount(0);
  await inSheet(app, 'Close').click();
  await expect(app.sheet().getByRole('region', { name: 'Mains' }).getByRole('button')).toHaveText(['Baked ziti']);
  await expect(inSheet(app, 'Get ideas')).toHaveCount(0);
});

test('a request that a person typed is remembered, and a ready-made one is not', async ({ app, page }) => {
  if (app.isWall) return;
  await asking(app, '&recipes');
  const before = app.sheet().last().getByRole('region', { name: 'Asked before' });
  await expect(before.getByRole('listitem')).toHaveText(['A soup for a cold day×', 'Dinner with ground beef×']);
  await before.getByRole('button', { name: 'Dinner with ground beef', exact: true }).click();
  await expect(app.sheet().last().getByLabel('What do you want to cook?')).toHaveValue('Dinner with ground beef');
  await inSheet(app, 'Kid-friendly dinner').click();
  await inSheet(app, 'Get ideas').click();
  await page.clock.runFor(2000);
  await inSheet(app, 'Ask for something else').click();
  await expect(before.getByRole('listitem')).toHaveCount(2);
  await app.sheet().last().getByLabel('What do you want to cook?').fill('Something with lentils');
  await inSheet(app, 'Get ideas').click();
  await page.clock.runFor(2000);
  await inSheet(app, 'Ask for something else').click();
  await expect(before.getByRole('listitem')).toHaveText(['Something with lentils×', 'A soup for a cold day×', 'Dinner with ground beef×']);
  await before.getByRole('button', { name: 'Forget A soup for a cold day' }).click();
  await expect(before.getByRole('listitem')).toHaveText(['Something with lentils×', 'Dinner with ground beef×']);
});

test('a request that is not about food, the daily limit and no connection each say so', async ({ app, page, context }) => {
  if (app.isWall) return;
  await asking(app);
  const ask = app.sheet().last().getByLabel('What do you want to cook?');
  await ask.fill('What is the weather tomorrow?');
  await inSheet(app, 'Get ideas').click();
  await page.clock.runFor(2000);
  await expect(alert(app)).toHaveText('Claude has no ideas for this request. Ask for a kind of meal or food.');
  await expect(ask).toHaveValue('What is the weather tomorrow?');
  await ask.fill('past the limit');
  await inSheet(app, 'Get ideas').click();
  await expect(alert(app)).toHaveText('That is enough for today. Try again tomorrow.');
  await context.setOffline(true);
  await expect(inSheet(app, 'Get ideas')).toBeDisabled();
  await expect(app.sheet().last().getByText('You are offline. Claude needs a connection.')).toBeVisible();
});

test('a starter set: Claude writes each ticked dish, and a dish that is there cannot be ticked', async ({ app, page }) => {
  await bank(app);
  if (app.isWall) return expect(inSheet(app, 'Starter recipes')).toHaveCount(0);
  const calls: string[] = [];
  page.on('console', (m) => { if (m.text().startsWith('askIdeas')) calls.push(m.text()); });
  await inSheet(app, 'Starter recipes').click();
  const sheet = app.sheet().last();
  await expect(sheet.getByRole('checkbox')).toHaveCount(20);
  await expect(inSheet(app, 'Add')).toBeDisabled();
  await axe(app);
  await sheet.getByRole('checkbox', { name: 'Pancakes' }).click();
  await sheet.getByRole('checkbox', { name: 'Banana bread' }).click();
  await sheet.getByRole('checkbox', { name: 'Tomato soup' }).click();
  await sheet.getByRole('checkbox', { name: 'Tomato soup' }).click();
  await expect(sheet.getByRole('checkbox', { checked: true })).toHaveCount(2);
  expect(calls).toEqual([]);
  await inSheet(app, 'Add 2').click();
  await expect(sheet.getByRole('status')).toContainText('Claude writes Pancakes (1 of 2).');
  await page.clock.runFor(2000);
  await expect(sheet.getByRole('status')).toContainText('Claude writes Banana bread (2 of 2).');
  await page.clock.runFor(2000);
  await expect(sheet.getByRole('status')).toHaveText('2 recipes are in your recipes.');
  expect(calls).toEqual(['askIdeas write', 'askIdeas write']);
  await expect(sheet.getByRole('checkbox')).toHaveCount(18);
  await expect(sheet.getByRole('button', { name: /^Pancakes\s*In your recipes$/ })).toBeDisabled();
  await axe(app);
  await inSheet(app, 'Close').click();
  await expect(app.sheet().getByRole('region', { name: 'Breakfast' }).getByRole('button')).toHaveText(['Pancakes']);
  await inSheet(app, 'Banana bread').click();
  await expect(facts(app)).toHaveText(['Baking and desserts', 'Serves 4', 'Made by Claude. Not cooked yet']);
  await expect(app.sheet().last().getByRole('list', { name: 'Instructions' }).getByRole('listitem')).toHaveCount(3);
});

test('the daily limit stops a starter set, and the rest stays ticked', async ({ app, page }) => {
  if (app.isWall) return;
  await bank(app, '&lowlimit');
  await inSheet(app, 'Starter recipes').click();
  const sheet = app.sheet().last();
  for (const name of ['Pancakes', 'Beef tacos', 'Fried rice', 'Tomato soup']) await sheet.getByRole('checkbox', { name }).click();
  await inSheet(app, 'Add 4').click();
  await page.clock.runFor(2000);
  await page.clock.runFor(2000);
  await expect(alert(app)).toHaveText('Fried rice: That is enough for today. Try again tomorrow.');
  await expect(sheet.getByRole('checkbox', { checked: true })).toHaveText(['Fried rice', 'Tomato soup']);
  await expect(inSheet(app, 'Add 2')).toBeEnabled();
  await expect(sheet.getByRole('status')).toHaveText('2 recipes are in your recipes.');
});
