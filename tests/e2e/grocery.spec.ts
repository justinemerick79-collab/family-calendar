import type { Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type App } from './app';

const full = { tag: '@full' };
const card = (page: Page, name: string | RegExp) => page.getByRole('region', { name, exact: typeof name === 'string' });
const needs = (page: Page) => card(page, 'Items we need');
const RUN = /^Grocery run, /;

/** On a phone only one list shows. */
async function show(app: App, name: string | RegExp) {
  if (app.isWall) return;
  const back = app.page.getByRole('button', { name: '‹ All lists' });
  if (await back.isVisible()) await back.click();
  if (name !== 'Items we need') await app.page.locator('.list-line', { hasText: name }).click();
}
async function add(page: Page, list: string | RegExp, item: string) {
  await card(page, list).getByPlaceholder('Add an item').fill(item);
  await card(page, list).getByRole('button', { name: 'Add', exact: true }).last().click();
}
async function newList(app: App, name: string) {
  await show(app, 'Items we need');
  await app.page.getByRole('button', { name: '+ New list' }).click();
  await app.sheet().getByLabel('List name').fill(name);
  await app.sheet().getByRole('button', { name: 'Save' }).click();
}
/** Plans a run for today with Milk and Bananas, not Sandwich bread. */
async function planRun(app: App) {
  await needs(app.page).getByRole('button', { name: 'Plan a run' }).click();
  await app.sheet().getByRole('checkbox', { name: 'Sandwich bread' }).click();
  await app.sheet().getByRole('button', { name: 'Save' }).click();
  await expect(app.sheet()).toHaveCount(0);
  await expect(card(app.page, RUN)).toBeVisible();
}
const openRun = async (app: App) => {
  await app.page.getByRole('navigation', { name: 'Sections' }).getByRole('button', { name: 'Calendar' }).click();
  await app.page.locator('.sidebar .chip', { hasText: 'Grocery run' }).click();
};

test('the old groceries are in "Items we need", and a list ends in 7 days', async ({ app, page }) => {
  await app.open();
  await app.openList('Groceries');
  await expect(needs(page).getByRole('checkbox')).toHaveCount(4);
  await expect(needs(page).getByRole('checkbox', { name: 'Eggs' })).toBeChecked();
  await newList(app, 'Costco');
  await expect(card(page, 'Costco')).toContainText('Ends Wed, Jan 20');
  await add(page, 'Costco', 'milk');
  await expect(card(page, 'Costco').getByRole('status')).toHaveText('milk is also on Items we need');
  await expect(card(page, 'Costco').getByPlaceholder('Add an item')).toBeFocused();
  await expect(card(page, 'Costco').getByRole('checkbox')).toHaveCount(1);
});

test('moves items to a new list and back with Undo, and removes one', async ({ app, page }) => {
  await app.open();
  await app.openList('Groceries');
  await needs(page).getByRole('button', { name: 'Move or remove' }).click();
  await expect(app.sheet().getByRole('button', { name: 'New list' })).toBeDisabled();
  await expect(app.sheet().getByText('From Items we need')).toBeInViewport();
  await app.sheet().getByRole('button', { name: 'Select all' }).click();
  await app.sheet().getByRole('button', { name: 'New list' }).click();
  await app.sheet().getByLabel('List name').fill('Costco');
  await app.sheet().getByRole('button', { name: 'Save' }).click();
  await expect(card(page, 'Costco').getByRole('checkbox')).toHaveCount(3);
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(card(page, 'Costco').getByRole('checkbox')).toHaveCount(0);
  await show(app, 'Items we need');
  await expect(needs(page).getByRole('checkbox')).toHaveCount(4);
  await needs(page).getByRole('button', { name: 'Move or remove' }).click();
  await app.sheet().getByRole('checkbox', { name: 'Milk' }).click();
  await app.sheet().getByRole('button', { name: 'Remove', exact: true }).click();
  await expect(needs(page).getByRole('checkbox', { name: 'Milk' })).toHaveCount(0);
  await expect(needs(page).getByRole('checkbox')).toHaveCount(3);
});

test('plans a run, adds a new item to it, and finishes it', async ({ app, page }) => {
  await app.open();
  await app.openList('Groceries');
  await planRun(app);
  await expect(card(page, 'Grocery run, Wed, Jan 13').getByRole('checkbox')).toHaveCount(2);
  await expect(card(page, RUN)).not.toContainText('new item');
  await show(app, 'Items we need');
  // Bread was left out on purpose. Eggs is ticked.
  await expect(needs(page).getByRole('checkbox')).toHaveCount(2);
  await page.clock.runFor(1000);
  await add(page, 'Items we need', 'Rice');
  await openRun(app);
  await app.sheet().getByRole('button', { name: 'Open list (2 left)' }).click();
  await expect(card(page, RUN)).toContainText('1 new item: Rice');
  await card(page, RUN).getByRole('button', { name: 'Add', exact: true }).first().click();
  await expect(card(page, RUN).getByRole('checkbox')).toHaveCount(3);
  await expect(card(page, RUN)).not.toContainText('new item');
  await card(page, RUN).getByRole('checkbox', { name: 'Milk' }).click();
  await card(page, RUN).getByRole('button', { name: 'Finish run' }).click();
  await expect(card(page, RUN)).toHaveCount(0);
  await expect(needs(page).getByRole('checkbox', { name: 'Rice' })).toBeVisible();
  await expect(needs(page).getByRole('checkbox', { name: 'Milk' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Undo' }).click();
  await show(app, RUN);
  await expect(card(page, RUN).getByRole('checkbox')).toHaveCount(3);
  await card(page, RUN).getByRole('button', { name: 'Finish run' }).click();
  // The event stays, with no list.
  await openRun(app);
  await expect(app.sheet().getByRole('button', { name: /Open list/ })).toHaveCount(0);
});

test('"Not this time" hides the message until the next new item', full, async ({ app, page }) => {
  await app.open();
  await app.openList('Groceries');
  await planRun(app);
  for (const item of ['Rice', 'Beans']) {
    await page.clock.runFor(1000);
    await show(app, 'Items we need');
    await add(page, 'Items we need', item);
    await show(app, RUN);
    await expect(card(page, RUN)).toContainText(`1 new item: ${item}`);
    await page.clock.runFor(1000);
    await card(page, RUN).getByRole('button', { name: 'Not this time' }).click();
    await expect(card(page, RUN)).not.toContainText('new item');
  }
});

test('an item that comes while the form of a run is open is new, not left out', full, async ({ app, page }) => {
  await app.open();
  await app.openList('Groceries');
  await needs(page).getByRole('button', { name: 'Plan a run' }).click();
  await page.clock.runFor(1000);
  // As from another phone: the form covers the list, so a person here cannot do this.
  await needs(page).evaluate((el) => {
    const field = el.querySelector('input')!;
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(field, 'Rice');
    field.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await needs(page).evaluate((el) => el.querySelector('form')!.requestSubmit());
  await expect(app.sheet().getByRole('checkbox', { name: 'Rice' })).not.toBeChecked();
  await app.sheet().getByRole('button', { name: 'Save' }).click();
  await expect(card(page, RUN)).toContainText('1 new item: Rice');
});

test('"Show day" shows the run also when the calendar shows one other person', full, async ({ app, page }) => {
  await app.open();
  await page.getByRole('group', { name: 'Show' }).getByRole('button', { name: 'Alex' }).click();
  await app.openList('Groceries');
  await needs(page).getByRole('button', { name: 'Plan a run' }).click();
  await app.sheet().getByRole('button', { name: 'Sam' }).click();
  await app.sheet().getByRole('button', { name: 'Save' }).click();
  await expect(app.sheet()).toHaveCount(0);
  await page.getByRole('navigation', { name: 'Sections' }).getByRole('button', { name: 'Calendar' }).click();
  await page.getByRole('group', { name: 'Show' }).getByRole('button', { name: 'Alex' }).click();
  await app.openList('Groceries');
  await show(app, RUN);
  await card(page, RUN).getByRole('button', { name: 'Show day' }).click();
  await expect(app.sheet().locator('.chip', { hasText: 'Grocery run' })).toBeVisible();
});

test('a view from before a move does not take the list back', full, async ({ app, page }) => {
  const view = (name: string) => page.getByRole('group', { name: 'View' }).getByRole('button', { name }).click();
  await app.open();
  await app.openList('Groceries');
  await planRun(app);
  await page.getByRole('navigation', { name: 'Sections' }).getByRole('button', { name: 'Calendar' }).click();
  for (const name of ['Week', 'Month']) {
    await view(name);
    await expect(page.locator('.view')).toHaveAttribute('aria-busy', 'false');
    await page.clock.runFor(1000);
  }
  await page.locator('.sidebar .chip', { hasText: 'Grocery run' }).click();
  await app.sheet().getByRole('button', { name: 'Edit' }).click();
  if (app.isWall) {
    await app.sheet().getByRole('button', { name: /^Start date/ }).click();
    await app.sheet().getByRole('button', { name: 'January 15', exact: true }).click();
  } else await app.sheet().getByLabel('Start date').fill('2027-01-15');
  await app.sheet().getByRole('button', { name: 'Save' }).click();
  await expect(app.sheet()).toHaveCount(0);
  // The day of the list, each time that it changes.
  await page.evaluate(() => {
    const seen = ((window as unknown as { seen: string[] }).seen = []) as string[];
    new MutationObserver(() => seen.push(document.body.textContent!.match(/Grocery run, \w+, Jan \d+/)?.[0] ?? '')).observe(document.body, { subtree: true, childList: true, characterData: true });
  });
  await view('Week');
  await page.clock.runFor(1000);
  await app.openList('Groceries');
  await show(app, RUN);
  await expect(card(page, 'Grocery run, Fri, Jan 15')).toBeVisible();
  expect(await page.evaluate(() => (window as unknown as { seen: string[] }).seen.filter((t) => t.includes('Jan 13')))).toEqual([]);
});

test('the check of a grocery is at the left, with a line through a bought item', async ({ app, page }) => {
  await app.open();
  await app.openList('Groceries');
  const eggs = needs(page).getByRole('checkbox', { name: 'Eggs' });
  expect((await eggs.locator('.box').boundingBox())!.x).toBeLessThan((await eggs.locator('.text').boundingBox())!.x);
  await expect(eggs.locator('.text')).toHaveCSS('text-decoration-line', 'line-through');
});

test('moves nothing when the event cannot be saved', async ({ app, page }) => {
  await app.open('&fail');
  await app.openList('Groceries');
  await needs(page).getByRole('button', { name: 'Plan a run' }).click();
  await app.sheet().getByLabel('Store').fill('Corner store');
  await app.sheet().getByRole('button', { name: 'Save' }).click();
  await expect(app.sheet().getByRole('alert')).toContainText('Google Calendar did not answer');
  await expect(app.sheet().getByLabel('Store')).toHaveValue('Corner store');
  await app.sheet().getByRole('button', { name: 'Close' }).click();
  await expect(needs(page).getByRole('checkbox')).toHaveCount(4);
  await expect(card(page, RUN)).toHaveCount(0);
});

test('a run takes its list to another day', async ({ app, page }) => {
  await app.open();
  await app.openList('Groceries');
  await planRun(app);
  await card(page, RUN).getByRole('button', { name: 'Show day' }).click();
  await app.sheet().locator('.chip', { hasText: 'Grocery run' }).click();
  await app.sheet().getByRole('button', { name: 'Edit' }).click();
  await expect(app.sheet().getByRole('group', { name: 'Repeats' })).toHaveCount(0);
  if (app.isWall) {
    await app.sheet().getByRole('button', { name: /^Start date/ }).click();
    await app.sheet().getByRole('button', { name: 'January 15', exact: true }).click();
  } else await app.sheet().getByLabel('Start date').fill('2027-01-15');
  await app.sheet().getByRole('button', { name: 'Save' }).click();
  await expect(app.sheet()).toHaveCount(0);
  await app.openList('Groceries');
  await show(app, RUN);
  await expect(card(page, 'Grocery run, Fri, Jan 15').getByRole('checkbox')).toHaveCount(2);
});

test('deleting a run gives back its items, but keeps a list that a person made', async ({ app, page }) => {
  await app.open();
  await app.openList('Groceries');
  const deleteRun = async () => {
    await openRun(app);
    await app.sheet().getByRole('button', { name: 'Delete' }).click();
    await app.sheet().getByRole('button', { name: 'Yes, delete it' }).click();
    await expect(app.sheet()).toHaveCount(0);
    await app.openList('Groceries');
  };
  await planRun(app);
  await deleteRun();
  await expect(needs(page).getByRole('checkbox')).toHaveCount(4);
  await expect(page.getByText(RUN)).toHaveCount(0);

  await newList(app, 'Costco');
  await add(page, 'Costco', 'Rice');
  await card(page, 'Costco').getByRole('button', { name: 'Plan a run' }).click();
  await app.sheet().getByRole('button', { name: 'Save' }).click();
  await expect(card(page, 'Costco').getByRole('button', { name: 'Finish run' })).toBeVisible();
  await expect(card(page, 'Costco').getByRole('checkbox', { name: 'Rice' })).toBeVisible();
  await deleteRun();
  await show(app, 'Costco');
  await expect(card(page, 'Costco')).toContainText('Ends Wed, Jan 20');
  await expect(card(page, 'Costco').getByRole('checkbox', { name: 'Rice' })).toBeVisible();
});

test('a list that ended gives back its open items, but not while a person looks', full, async ({ app, page }) => {
  await app.open('&manylists');
  await app.openList('Groceries');
  const count = () => needs(page).getByRole('checkbox').count();
  await expect(needs(page)).toBeVisible();
  const before = await count();
  await page.clock.runFor(40_000);
  await expect(page.getByText('Party')).toBeVisible();
  await page.getByRole('navigation', { name: 'Sections' }).getByRole('button', { name: 'Calendar' }).click();
  await page.clock.runFor(40_000);
  await app.openList('Groceries');
  await expect(page.getByText('Party')).toHaveCount(0);
  // Party had 6 items. Item 36 and no other was bought.
  expect(await count()).toBe(before + 5);
});

test('lists work with no connection, and a run waits', full, async ({ app, page, context }) => {
  await app.open();
  await app.openList('Groceries');
  await context.setOffline(true);
  await expect(needs(page).getByRole('button', { name: 'Offline' })).toBeDisabled();
  await newList(app, 'Costco');
  await add(page, 'Costco', 'Rice');
  await expect(card(page, 'Costco').getByRole('checkbox', { name: 'Rice' })).toBeVisible();
  await context.setOffline(false);
});

test('many items and long names can all be read and reached', full, async ({ app, page }) => {
  await app.open('&manylists');
  await app.openList('Groceries');
  for (const look of ['light', 'dark']) {
    if (look === 'dark') {
      if (!app.isWall) break;
      await page.getByRole('button', { name: 'Use dark look' }).click();
    }
    const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
    expect(violations.map((v) => `${look}: ${v.id} ${v.nodes[0]!.target}`)).toEqual([]);
  }
  // Nothing makes the page itself wider than the screen.
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  const long = /^A very long name/;
  await show(app, long);
  const box = card(page, long).getByRole('checkbox').last();
  await box.scrollIntoViewIfNeeded();
  await expect(box).toBeInViewport();
});
