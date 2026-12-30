import type { Locator, Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { crowded, expect, test, type App } from './app';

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
  await card(page, list).locator('.add-item button').click();
}
async function newList(app: App, name: string, ...items: string[]) {
  await show(app, 'Items we need');
  await app.page.getByRole('button', { name: '+ New list' }).click();
  await app.sheet().getByLabel('List name').fill(name);
  const field = app.sheet().getByPlaceholder('Add an item');
  for (const item of items) {
    await field.fill(item);
    await field.press('Enter');
  }
  await app.sheet().getByRole('button', { name: 'Save' }).click();
  await expect(app.sheet()).toHaveCount(0);
}
/** The words of its items, without "Bought". */
const itemsOf = (page: Page, name: string | RegExp) => card(page, name).locator('li .text');
const select = (page: Page, list: string | RegExp, item: string) => card(page, list).getByRole('button', { name: item, exact: true }).click();
const undo = (page: Page) => page.getByRole('button', { name: 'Undo' }).click();
/** A run in this hour with Milk, Bananas and Sandwich bread. */
async function startRun(app: App) {
  await needs(app.page).getByRole('button', { name: 'Start now' }).click();
  await expect(card(app.page, RUN)).toContainText('Shopping now');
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
  await expect(itemsOf(page, 'Items we need')).toHaveText(['Milk', 'Bananas', 'Sandwich bread', 'Eggs']);
  // Checked before items could only be checked in a run.
  await needs(page).getByRole('button', { name: 'Clear checked (1)' }).click();
  await expect(itemsOf(page, 'Items we need')).toHaveCount(3);
  await newList(app, 'Costco');
  await expect(card(page, 'Costco')).toContainText('ends Wed, Jan 20');
  await expect(card(page, 'Costco')).toContainText('Nothing needed');
});

test('nothing can be crossed off before a run: a tap selects, to move or delete', async ({ app, page }) => {
  await app.open();
  await app.openList('Groceries');
  await expect(needs(page).getByRole('checkbox')).toHaveCount(0);
  await newList(app, 'Costco');
  await show(app, 'Items we need');
  await select(page, 'Items we need', 'Milk');
  await select(page, 'Items we need', 'Bananas');
  await expect(needs(page)).toContainText('2 selected');
  await needs(page).getByRole('button', { name: 'Move to' }).click();
  await app.sheet().getByRole('button', { name: 'Costco' }).click();
  await expect(itemsOf(page, 'Items we need')).toHaveText(['Sandwich bread', 'Eggs']);
  await undo(page);
  await expect(itemsOf(page, 'Items we need')).toHaveCount(4);
  await select(page, 'Items we need', 'Milk');
  await needs(page).getByRole('button', { name: 'Delete' }).click();
  await expect(app.sheet()).toHaveCount(0);
  await expect(itemsOf(page, 'Items we need')).toHaveText(['Bananas', 'Sandwich bread', 'Eggs']);
  await undo(page);
  await expect(itemsOf(page, 'Items we need')).toHaveCount(4);
  await select(page, 'Items we need', 'Milk');
  await needs(page).getByRole('button', { name: 'Cancel' }).click();
  await expect(needs(page).getByRole('button', { name: 'Plan a run' })).toBeVisible();
});

test('makes a new list with moved and new items in one step', async ({ app, page }) => {
  await app.open();
  await app.openList('Groceries');
  await select(page, 'Items we need', 'Milk');
  await needs(page).getByRole('button', { name: 'Move to' }).click();
  await app.sheet().getByRole('button', { name: '+ New list' }).click();
  await app.sheet().getByRole('button', { name: 'Save' }).click();
  await expect(app.sheet().getByRole('alert')).toHaveText('Type a name.');
  await app.sheet().getByLabel('List name').fill('Costco');
  const field = app.sheet().getByPlaceholder('Add an item');
  await field.fill('milk');
  await field.press('Enter');
  await expect(app.sheet().getByRole('status')).toHaveText('milk is here already');
  await field.fill('banana');
  await field.press('Enter');
  await expect(app.sheet().getByRole('status')).toHaveText('Moves here from Items we need');
  await field.fill('Soap');
  await field.press('Enter');
  await app.sheet().getByRole('button', { name: 'Take out Soap' }).click();
  // Still in the field.
  await field.fill('Rice');
  await app.sheet().getByRole('button', { name: 'Save' }).click();
  expect((await itemsOf(page, 'Costco').allTextContents()).sort()).toEqual(['Bananas', 'Milk', 'Rice']);
  await undo(page);
  await expect(card(page, 'Costco')).toHaveCount(0);
  await expect(itemsOf(page, 'Items we need')).toHaveCount(4);
});

test('a list never has the same item two times', async ({ app, page }) => {
  await app.open();
  await app.openList('Groceries');
  await add(page, 'Items we need', 'banana');
  await expect(needs(page).getByRole('status')).toHaveText('Bananas is here already');
  await expect(needs(page).locator('li.found')).toHaveText('Bananas');
  await expect(itemsOf(page, 'Items we need')).toHaveCount(4);
  await newList(app, 'Costco', 'Rice', 'Milk');
  await expect(itemsOf(page, 'Costco')).toHaveCount(2);
  await add(page, 'Costco', 'bananas');
  await expect(card(page, 'Costco').getByRole('status')).toHaveText('Moved from Items we need');
  await expect(card(page, 'Costco').getByPlaceholder('Add an item')).toBeFocused();
  await show(app, 'Items we need');
  await expect(itemsOf(page, 'Items we need')).toHaveText(['Sandwich bread', 'Eggs']);
  await add(page, 'Items we need', 'rice');
  await expect(needs(page).getByRole('status')).toContainText('rice is already on Costco');
  await expect(itemsOf(page, 'Items we need')).toHaveCount(2);
  await needs(page).getByRole('button', { name: 'Add anyway' }).click();
  await expect(itemsOf(page, 'Items we need')).toHaveCount(3);
  await show(app, 'Costco');
  await select(page, 'Costco', 'Rice');
  await card(page, 'Costco').getByRole('button', { name: 'Move to' }).click();
  await app.sheet().getByRole('button', { name: 'Items we need' }).click();
  await expect(page.getByText('Moved to Items we need. 1 was there already.')).toBeVisible();
  await show(app, 'Items we need');
  await expect(itemsOf(page, 'Items we need')).toHaveCount(3);
});

test('the delete icon asks only when something would be lost', async ({ app, page }) => {
  await app.open();
  await app.openList('Groceries');
  const remove = () => card(page, 'Costco').getByRole('button', { name: 'Delete Costco' }).click();
  await expect(needs(page).getByRole('button', { name: /^Delete/ })).toHaveCount(0);
  await newList(app, 'Costco');
  await remove();
  await expect(app.sheet()).toHaveCount(0);
  await expect(card(page, 'Costco')).toHaveCount(0);
  await undo(page);
  await show(app, 'Costco');
  await add(page, 'Costco', 'Rice');
  await remove();
  await expect(app.sheet().getByRole('heading', { name: 'Delete Costco and its 1 item?' })).toBeVisible();
  await app.sheet().getByRole('button', { name: 'Cancel' }).click();
  await expect(itemsOf(page, 'Costco')).toHaveCount(1);
  await remove();
  await app.sheet().getByRole('button', { name: 'Keep the items' }).click();
  await expect(card(page, 'Costco')).toHaveCount(0);
  await expect(itemsOf(page, 'Items we need').filter({ hasText: 'Rice' })).toHaveCount(1);
  await newList(app, 'Costco', 'Beans');
  await remove();
  await app.sheet().getByRole('button', { name: 'Delete list and items' }).click();
  await expect(card(page, 'Costco')).toHaveCount(0);
  await expect(page.getByText('Beans')).toHaveCount(0);
  // It is not a list that is over.
  await page.getByRole('button', { name: 'Archived lists' }).click();
  await expect(app.sheet()).toContainText('No archived lists yet.');
});

test('a list with a planned run goes together with its event', async ({ app, page }) => {
  await app.open();
  await app.openList('Groceries');
  await planRun(app);
  await card(page, RUN).getByRole('button', { name: /^Delete Grocery run/ }).click();
  await expect(app.sheet()).toContainText('This also deletes the grocery run on Wed, Jan 13 from the calendar.');
  await app.sheet().getByRole('button', { name: 'Keep the items' }).click();
  await expect(app.sheet()).toHaveCount(0);
  await expect(itemsOf(page, 'Items we need')).toHaveCount(4);
  await page.getByRole('navigation', { name: 'Sections' }).getByRole('button', { name: 'Calendar' }).click();
  await expect(page.locator('.sidebar .chip', { hasText: 'Dentist' })).toBeVisible();
  await expect(page.locator('.sidebar .chip', { hasText: 'Grocery run' })).toHaveCount(0);
});

test('"Start now" puts the run on the calendar, and "End run" keeps the list', async ({ app, page }) => {
  await app.open();
  await app.openList('Groceries');
  await startRun(app);
  await expect(card(page, 'Grocery run, Wed, Jan 13').getByRole('checkbox')).toHaveCount(3);
  await expect(card(page, RUN).getByRole('button', { name: /^Delete/ })).toHaveCount(0);
  const milk = card(page, RUN).getByRole('checkbox', { name: 'Milk' });
  expect((await milk.locator('.box').boundingBox())!.x).toBeLessThan((await milk.locator('.text').boundingBox())!.x);
  await milk.click();
  await expect(milk).toBeChecked();
  await expect(milk.locator('.text')).toHaveCSS('text-decoration-line', 'line-through');
  await expect(card(page, RUN)).toContainText('Shopping now 1 of 3');
  await openRun(app);
  await expect(app.sheet()).toContainText('8 – 9 AM');
  await app.sheet().getByRole('button', { name: 'Open list (2 left)' }).click();
  // Typed again, so it is needed again.
  await add(page, RUN, 'milk');
  await expect(card(page, RUN)).toContainText('0 of 3');
  await card(page, RUN).getByRole('checkbox', { name: 'Milk' }).click();
  await card(page, RUN).getByRole('button', { name: 'Select' }).click();
  await select(page, RUN, 'Bananas');
  await card(page, RUN).getByRole('button', { name: 'Delete' }).click();
  await expect(card(page, RUN)).toContainText('1 of 2');
  await card(page, RUN).getByRole('button', { name: 'End run' }).click();
  await expect(page.getByText('1 item went back to Items we need.')).toBeVisible();
  await expect(itemsOf(page, 'Items we need')).toHaveText(['Sandwich bread', 'Eggs']);
  await undo(page);
  await show(app, RUN);
  await expect(card(page, RUN)).toContainText('1 of 2');
  await card(page, RUN).getByRole('button', { name: 'End run' }).click();
  await page.getByRole('button', { name: 'Archived lists' }).click();
  await app.sheet().getByRole('button', { name: /^Grocery run, Wed, Jan 13/ }).click();
  await expect(app.sheet().locator('li')).toHaveText([/Sandwich bread.*Not bought/, /Milk.*Bought/]);
  await app.sheet().getByRole('button', { name: 'Select all' }).click();
  await app.sheet().getByRole('button', { name: 'Copy to' }).click();
  await app.sheet().last().getByRole('button', { name: 'Items we need' }).click();
  await expect(page.getByText('1 copied to Items we need. 1 was there already.')).toBeVisible();
  await expect(itemsOf(page, 'Items we need')).toHaveText(['Sandwich bread', 'Milk', 'Eggs']);
  // The event stays, with no list.
  await openRun(app);
  await expect(app.sheet().getByRole('button', { name: /Open list/ })).toHaveCount(0);
});

test('copies an archived list to a new list', full, async ({ app, page }) => {
  await app.open('&manylists');
  await app.openList('Groceries');
  await page.getByRole('button', { name: 'Archived lists' }).click();
  // 100 lists, one for every four days: those of more than a year ago are gone.
  await expect(app.sheet().locator('.list-line')).toHaveCount(92);
  await app.sheet().getByRole('button', { name: /^Market 1 / }).first().click();
  await app.sheet().getByRole('button', { name: 'Select all' }).click();
  await app.sheet().getByRole('button', { name: 'Copy to' }).click();
  await app.sheet().last().getByRole('button', { name: '+ New list' }).click();
  await app.sheet().getByLabel('List name').fill('Saturday');
  await app.sheet().getByRole('button', { name: 'Save' }).click();
  await expect(itemsOf(page, 'Saturday')).toHaveText(['Apples', 'Rice', 'Oat milk', 'Paper towels']);
});

test('"Undo" after "Start now" takes the run off the calendar', async ({ app, page }) => {
  await app.open();
  await app.openList('Groceries');
  await startRun(app);
  await undo(page);
  await expect(card(page, RUN)).toHaveCount(0);
  await expect(itemsOf(page, 'Items we need')).toHaveCount(4);
  await page.getByRole('navigation', { name: 'Sections' }).getByRole('button', { name: 'Calendar' }).click();
  await expect(page.locator('.sidebar .chip', { hasText: 'Dentist' })).toBeVisible();
  await expect(page.locator('.sidebar .chip', { hasText: 'Grocery run' })).toHaveCount(0);
});

test('a planned run starts at its time, or earlier with "Start now" and the same event', async ({ app, page }) => {
  await app.open();
  await app.openList('Groceries');
  await planRun(app);
  await expect(card(page, RUN)).toContainText('run Wed, Jan 13, 9 AM');
  await expect(card(page, RUN).getByRole('checkbox')).toHaveCount(0);
  await card(page, RUN).getByRole('button', { name: 'Start now' }).click();
  await expect(card(page, RUN)).toContainText('Shopping now 0 of 2');
  await undo(page);
  await expect(card(page, RUN)).toContainText('run Wed, Jan 13, 9 AM');
  await card(page, RUN).getByRole('button', { name: 'Start now' }).click();
  await expect(card(page, RUN)).toContainText('Shopping now');
  await page.getByRole('navigation', { name: 'Sections' }).getByRole('button', { name: 'Calendar' }).click();
  await expect(page.locator('.sidebar .chip', { hasText: 'Grocery run' })).toHaveCount(1);
  await expect(page.locator('.sidebar .chip', { hasText: 'Grocery run' })).toContainText('8 – 9 AM');
  // In the store the list is one tap away.
  await app.openList('Groceries');
  await expect(card(page, RUN)).toBeVisible();
});

test('a planned run starts by itself, also with no connection', full, async ({ app, page, context }) => {
  await app.open();
  await app.openList('Groceries');
  await planRun(app);
  await context.setOffline(true);
  await page.clock.setSystemTime(new Date('2027-01-13T09:00:05-08:00'));
  await page.clock.runFor(6000);
  await card(page, RUN).getByRole('checkbox', { name: 'Milk' }).click();
  await expect(card(page, RUN)).toContainText('Shopping now 1 of 2');
  await card(page, RUN).getByRole('button', { name: 'End run' }).click();
  await expect(itemsOf(page, 'Items we need')).toHaveText(['Bananas', 'Sandwich bread', 'Eggs']);
  await context.setOffline(false);
});

test('changes nothing when the calendar does not answer', full, async ({ app, page }) => {
  await app.open('&fail');
  await app.openList('Groceries');
  await needs(page).getByRole('button', { name: 'Start now' }).click();
  await expect(page.getByRole('alert')).toContainText('Google Calendar did not answer');
  await expect(itemsOf(page, 'Items we need')).toHaveCount(4);
  await expect(needs(page).getByRole('button', { name: 'Start now' })).toBeEnabled();
});

test('a new item at home comes to the list of the run', async ({ app, page }) => {
  await app.open();
  await app.openList('Groceries');
  await planRun(app);
  await expect(itemsOf(page, RUN)).toHaveText(['Milk', 'Bananas']);
  await expect(card(page, RUN)).not.toContainText('new item');
  await show(app, 'Items we need');
  await expect(itemsOf(page, 'Items we need')).toHaveText(['Sandwich bread', 'Eggs']);
  await page.clock.runFor(1000);
  await add(page, 'Items we need', 'Rice');
  await show(app, RUN);
  await expect(card(page, RUN)).toContainText('1 new item: Rice');
  // The start does not answer the message.
  await card(page, RUN).getByRole('button', { name: 'Start now' }).click();
  await expect(card(page, RUN)).toContainText('Shopping now');
  await expect(card(page, RUN)).toContainText('1 new item: Rice');
  await card(page, RUN).locator('.fresh').getByRole('button', { name: 'Add' }).click();
  await expect(itemsOf(page, RUN)).toHaveCount(3);
  await expect(card(page, RUN)).not.toContainText('new item');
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

test('moves nothing when the event cannot be saved', async ({ app, page }) => {
  await app.open('&fail');
  await app.openList('Groceries');
  await needs(page).getByRole('button', { name: 'Plan a run' }).click();
  await app.sheet().getByLabel('Store').fill('Corner store');
  await app.sheet().getByRole('button', { name: 'Save' }).click();
  await expect(app.sheet().getByRole('alert')).toContainText('Google Calendar did not answer');
  await expect(app.sheet().getByLabel('Store')).toHaveValue('Corner store');
  await app.sheet().getByRole('button', { name: 'Close' }).click();
  await expect(itemsOf(page, 'Items we need')).toHaveCount(4);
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
  await expect(itemsOf(page, 'Grocery run, Fri, Jan 15')).toHaveCount(2);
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
  await expect(itemsOf(page, 'Items we need')).toHaveCount(4);
  await expect(page.getByText(RUN)).toHaveCount(0);

  await newList(app, 'Costco', 'Rice');
  await card(page, 'Costco').getByRole('button', { name: 'Plan a run' }).click();
  await app.sheet().getByRole('button', { name: 'Save' }).click();
  await expect(card(page, 'Costco')).toContainText('run Wed, Jan 13, 9 AM');
  await expect(itemsOf(page, 'Costco')).toHaveText(['Rice']);
  await page.getByRole('navigation', { name: 'Sections' }).getByRole('button', { name: 'Calendar' }).click();
  await expect(page.locator('.sidebar .chip', { hasText: 'Grocery run: Costco' })).toBeVisible();
  await deleteRun();
  await show(app, 'Costco');
  await expect(card(page, 'Costco')).toContainText('ends Wed, Jan 20');
  await expect(itemsOf(page, 'Costco')).toHaveText(['Rice']);
});

test('a list that ended gives back its open items, but not while a person looks', full, async ({ app, page }) => {
  await app.open('&manylists');
  await app.openList('Groceries');
  const count = () => itemsOf(page, 'Items we need').count();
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
  await page.getByRole('button', { name: 'Archived lists' }).click();
  await expect(app.sheet().getByRole('button', { name: /^Party/ })).toContainText('No run');
});

test('lists work with no connection, and a run waits', full, async ({ app, page, context }) => {
  await app.open();
  await app.openList('Groceries');
  await context.setOffline(true);
  await expect(needs(page).getByRole('button', { name: 'Offline' })).toBeDisabled();
  await newList(app, 'Costco', 'Rice');
  await expect(itemsOf(page, 'Costco')).toHaveText(['Rice']);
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
  const box = card(page, long).locator('li button').last();
  await box.scrollIntoViewIfNeeded();
  await expect(box).toBeInViewport();
});

test('nothing touches in a list, a selection, a run, a new list and the archive, and all can be read', full, async ({ app, page }) => {
  await app.open('&manylists');
  if (app.isWall) await page.getByRole('button', { name: 'Use dark look' }).click();
  await app.openList('Groceries');
  const check = async (what: string, part: Locator) => {
    expect(await crowded(part, app.isWall), what).toEqual([]);
    const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
    expect(violations.map((v) => `${what}: ${v.id} ${v.nodes[0]!.target}`)).toEqual([]);
  };
  await show(app, 'Costco');
  const costco = card(page, 'Costco');
  await check('list', costco);
  await select(page, 'Costco', 'Item 31');
  await check('selection', costco);
  await costco.getByRole('button', { name: 'Cancel' }).click();
  await costco.getByRole('button', { name: 'Delete Costco' }).click();
  await check('delete', app.sheet().locator('.sheet-body'));
  await app.sheet().getByRole('button', { name: 'Cancel' }).click();
  await costco.getByRole('button', { name: 'Start now' }).click();
  await expect(costco).toContainText('Shopping now');
  await page.clock.runFor(9000);
  await costco.getByRole('checkbox', { name: 'Item 31' }).click();
  await check('run', costco);
  await show(app, 'Items we need');
  await page.getByRole('button', { name: '+ New list' }).click();
  await app.sheet().getByPlaceholder('Add an item').fill('Soap');
  await app.sheet().getByPlaceholder('Add an item').press('Enter');
  await check('new list', app.sheet().locator('.sheet-body'));
  await app.sheet().getByRole('button', { name: 'Close' }).click();
  await page.getByRole('button', { name: 'Archived lists' }).click();
  await expect(app.sheet().locator('.list-line').first()).toBeVisible();
  const tight = await app.sheet().locator('.list-line').evaluateAll((all) => all.filter((el) => el.querySelector('small')!.offsetHeight + 12 > el.clientHeight).length);
  expect(tight, 'archived lists whose words do not fit').toBe(0);
  await app.sheet().getByRole('button', { name: /^Market 1 / }).first().click();
  await app.sheet().getByRole('button', { name: 'Select all' }).click();
  await check('archive', app.sheet().locator('.sheet-body'));
});

test('the buttons of a list have their space on a laptop, a tablet and a small phone', full, async ({ app, page }) => {
  // The wall has one size.
  if (app.isWall) return;
  for (const [width, height] of [[1440, 900], [1024, 768], [320, 568]] as const) {
    await page.setViewportSize({ width, height });
    await app.open('&manylists');
    await page.getByRole('button', { name: 'Groceries' }).first().click();
    if (width < 700) await page.locator('.list-line', { hasText: 'Costco' }).click();
    const costco = card(page, 'Costco');
    expect(await crowded(costco, false), `${width} list`).toEqual([]);
    await select(page, 'Costco', 'Item 31');
    // The selection bar stays in sight, so it is above other things while the page is scrolled.
    await page.evaluate(() => scrollTo(0, 0));
    expect(await crowded(costco, false), `${width} selection`).toEqual([]);
    await costco.getByRole('button', { name: 'Cancel' }).click();
    await costco.getByRole('button', { name: 'Start now' }).click();
    await expect(costco).toContainText('Shopping now');
    // The Undo bar goes away.
    await page.clock.runFor(9000);
    expect(await crowded(costco, false), `${width} run`).toEqual([]);
  }
});

test('a low window still shows some items of a long list', full, async ({ app, page }) => {
  if (app.isWall) return;
  await page.setViewportSize({ width: 1024, height: 420 });
  await app.open('&manylists');
  await page.getByRole('button', { name: 'Groceries' }).first().click();
  expect(await needs(page).locator('.rows').evaluate((el) => el.clientHeight)).toBeGreaterThan(150);
});
