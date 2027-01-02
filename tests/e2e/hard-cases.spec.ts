import AxeBuilder from '@axe-core/playwright';
import { BUILT } from '../../playwright.config';
import { expect, test } from './app';

const full = { tag: '@full' };

test('keeps the form when a save fails', full, async ({ app, page }) => {
  await app.open('&fail');
  await page.getByRole('button', { name: '+ Add' }).click();
  await app.sheet().getByLabel('Title').fill('Piano lesson');
  await app.sheet().getByRole('button', { name: 'Save' }).click();
  await expect(app.sheet().getByRole('alert')).toContainText('Google Calendar did not answer');
  await expect(app.sheet().getByLabel('Title')).toHaveValue('Piano lesson');
});

test('locks events and keeps lists working with no connection', full, async ({ app, page, context }) => {
  await app.open();
  await context.setOffline(true);
  await expect(page.getByRole('status')).toContainText('Offline');
  await expect(page.getByRole('button', { name: '+ Add', exact: true })).toBeDisabled();
  await app.openList('Groceries');
  await page.getByRole('button', { name: 'Milk', exact: true }).click();
  await page.getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Milk', exact: true })).toHaveCount(0);
  await context.setOffline(false);
  await expect(page.getByRole('status').filter({ hasText: 'Offline' })).toHaveCount(0);
});

test('the built app opens with no connection', full, async ({ page, context }) => {
  await page.goto(BUILT);
  await expect(page.getByRole('button', { name: 'Sign in with Google' })).toBeVisible();
  await expect.poll(() => page.evaluate(async () => {
    const names = await caches.keys();
    return (await Promise.all(names.map(async (n) => (await (await caches.open(n)).keys()).length))).reduce((a, b) => a + b, 0);
  })).toBeGreaterThan(2);
  await page.evaluate(() => localStorage.setItem('family-calendar-look', '{"choice":"dark"}'));
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole('button', { name: 'Sign in with Google' })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  expect(await page.evaluate(async () => (await document.fonts.load('16px Figtree')).length)).toBe(1);
});

test('shows an all-day event on each of its days', full, async ({ app }) => {
  await app.open();
  await app.day('Friday, January 15').click();
  await expect(app.sheet().getByRole('button', { name: /Grandma visits All day/ })).toBeVisible();
});

test('locks the days of a repeat pattern that the app does not understand', full, async ({ app }) => {
  await app.open();
  await app.day('Thursday, January 14').click();
  await app.sheet().getByRole('button', { name: /Trash and recycling/ }).click();
  await app.sheet().getByRole('button', { name: 'Edit' }).click();
  await app.sheet().getByRole('button', { name: 'Whole series' }).click();
  await expect(app.sheet()).toContainText('own repeat pattern');
  await expect(app.sheet().getByLabel('Start date')).toBeDisabled();
});

test('types with the wall keyboard', full, async ({ app, page }) => {
  await app.open();
  await page.getByRole('button', { name: '+ Add' }).click();
  await app.sheet().getByLabel('Title').click();
  const keyboard = page.locator('.keyboard');
  if (!app.isWall) return expect(keyboard).toHaveCount(0);
  for (const key of ['q', 'w', 'e']) await keyboard.getByRole('button', { name: key, exact: true, includeHidden: true }).or(keyboard.getByRole('button', { name: key.toUpperCase(), exact: true })).first().click();
  await expect(app.sheet().getByLabel('Title')).toHaveValue(/^qwe$/i);
  await keyboard.getByRole('button', { name: 'Hide keyboard' }).click();
  await expect(keyboard).toHaveCount(0);
  await expect(app.sheet().getByLabel('Title')).toHaveValue(/^qwe$/i);
});

for (const look of ['light', 'dark'] as const) test(`has no accessibility failures in the ${look} look`, full, async ({ app, page }) => {
  await page.addInitScript((choice) => localStorage.setItem('family-calendar-look', JSON.stringify({ choice })), look);
  await app.open('&routines&report&rewards&kids');
  await expect(page.locator('html')).toHaveAttribute('data-theme', look);
  const check = async (screen: string) => {
    const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
    expect.soft(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(', ')}`), screen).toEqual([]);
  };
  await check('month');
  await page.locator('.weather').click();
  await check('weather');
  await app.sheet().getByRole('button', { name: 'Close' }).click();
  if (app.isWall) {
    await page.getByRole('button', { name: 'Hide sidebar' }).click();
    await check('closed sidebar');
    await page.getByRole('button', { name: 'Show sidebar' }).click();
  }
  await page.getByRole('button', { name: 'Week', exact: true }).click();
  await check('week');
  await page.getByRole('button', { name: 'Day', exact: true }).click();
  await check('day');
  await page.getByRole('button', { name: '+ Add' }).click();
  await check('event form');
  await app.sheet().getByRole('button', { name: 'Custom', exact: true }).click();
  await app.sheet().getByRole('button', { name: 'After some times' }).click();
  await check('repeat pattern');
  await app.sheet().getByRole('button', { name: 'Close' }).click();
  await page.getByRole('button', { name: 'Settings' }).click();
  await check('settings');
  await app.sheet().getByRole('button', { name: '+ Add school' }).click();
  await app.sheet().last().getByRole('button', { name: 'Wednesday' }).click();
  await app.sheet().last().getByRole('button', { name: 'Early', exact: true }).click();
  await app.sheet().last().getByRole('button', { name: 'Set dates' }).click();
  await check('school form');
  await app.sheet().last().getByRole('button', { name: 'Close' }).click();
  await page.getByRole('button', { name: 'Add person' }).click();
  await check('add person');
  await page.getByRole('dialog', { name: 'Add person' }).getByRole('button', { name: 'Close' }).click();
  await app.sheet().getByRole('button', { name: 'Close' }).click();
  await page.getByRole('button', { name: 'Timer' }).click();
  await check('timer choices');
  await page.getByRole('button', { name: 'Start 15 minutes' }).click();
  await check('small timer');
  await page.getByRole('button', { name: /^Timer, / }).click();
  await check('timer');
  await app.sheet().getByRole('button', { name: 'Make small' }).click();
  await page.getByRole('navigation', { name: 'Sections' }).getByRole('button', { name: 'Meals', exact: true }).click();
  await check('dinner');
  await page.getByRole('region', { name: 'Meals' }).getByRole('group', { name: 'Today' }).getByRole('button').first().click();
  await check('dinner sheet');
  await app.sheet().getByRole('button', { name: 'Close' }).click();
  await page.getByRole('button', { name: 'Recipes', exact: true }).click();
  await app.sheet().getByRole('button', { name: 'Tacos' }).click();
  await check('meal');
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  for (const list of ['Groceries', 'Tasks', 'Notes'] as const) {
    await app.openList(list);
    await check(list);
    if (list === 'Groceries') {
      await page.getByRole('button', { name: 'Milk', exact: true }).click();
      await page.getByRole('button', { name: 'Move to' }).click();
      await check('move groceries');
      await app.sheet().getByRole('button', { name: 'New list' }).click();
      await check('new grocery list');
      await app.sheet().getByRole('button', { name: 'Close' }).click();
      await page.getByRole('button', { name: 'Cancel' }).click();
      await page.getByRole('button', { name: 'Plan a run' }).click();
      await check('plan a run');
      await app.sheet().getByRole('button', { name: 'Save' }).click();
      await expect(app.sheet()).toHaveCount(0);
      await check('a grocery run');
    }
    if (list !== 'Tasks') continue;
    await page.getByRole('button', { name: 'Add task' }).click();
    await app.sheet().getByRole('button', { name: 'On days' }).click();
    await check('chore form');
    await app.sheet().getByRole('button', { name: 'Routine', exact: true }).click();
    await app.sheet().getByRole('button', { name: 'Alex' }).click();
    for (const step of ['Zzz', 'Put on the shoes that stand next to the door of the garage']) {
      await app.sheet().getByLabel('Add a step').fill(step);
      await app.sheet().getByRole('button', { name: 'Add', exact: true }).click();
    }
    await app.sheet().getByRole('button', { name: 'Change Zzz' }).click();
    await check('routine form');
    await app.sheet().getByRole('button', { name: 'Close' }).click();
    await page.getByRole('button', { name: 'All tasks' }).click();
    await check('all tasks');
    await app.sheet().getByRole('group', { name: 'Skip today' }).getByRole('button', { name: 'Sam' }).click();
    await app.sheet().getByRole('button', { name: 'Close' }).click();
    await check('a skipped day');
    await page.getByRole('button', { name: /^Stars/ }).first().click();
    if (!app.isWall) await app.sheet().getByRole('button', { name: 'Spend stars' }).click();
    await check('stars');
    await app.sheet().getByRole('button', { name: 'Close' }).click();
    await page.getByRole('button', { name: 'Week report' }).click();
    await expect(app.sheet()).toContainText('1 chore missed');
    await check('week report');
    await app.sheet().getByRole('button', { name: 'Close' }).click();
  }
});
