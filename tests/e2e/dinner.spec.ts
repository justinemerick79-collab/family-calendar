import AxeBuilder from '@axe-core/playwright';
import { crowded, expect, test, type App } from './app';

// "Pizza" is a name from before the recipe bank: it has no link and no recipe, so the bank does not show it.
// The demo has Tacos today (Wednesday, January 13), Pizza on Friday and Leftovers on Saturday. Tacos has a link.
const line = (app: App) => app.page.locator('.sidebar .dinner-line');
const row = (app: App, day: string) => app.page.getByRole('region', { name: 'Meals' }).getByRole('group', { name: day });
/** Opens the first meal of the day, or the form for a new one if it has none. */
const tap = (app: App, day: string) => row(app, day).getByRole('button').first().click();
/** A button, or a row of a list by its title: the name of a row has its second line too. */
const press = (app: App, name: string | RegExp) => app.sheet().last().getByRole('button', { name, exact: true }).or(app.sheet().last().locator('.title-line > :first-child').filter({ has: app.page.locator('b').getByText(name, { exact: true }) })).first().click();
const place = (app: App, name: string) => app.page.getByRole('navigation', { name: 'Sections' }).getByRole('button', { name, exact: true }).click();
const start = async (app: App) => {
  await app.open();
  await place(app, 'Meals');
};
const field = (app: App) => app.sheet().getByLabel('Recipe, name or link');
const card = (app: App) => app.sheet().getByRole('group', { name: 'Chosen meal' });
/** The line at the top of the form, which says the meal and the day. A tap opens the day and the four meals. */
const when = (app: App) => app.sheet().locator('.meal-when');
const kinds = async (app: App) => {
  if ((await when(app).getAttribute('aria-expanded')) === 'false') await when(app).click();
  return app.sheet().getByRole('group', { name: 'Which meal' });
};
const add = async (app: App, name: string) => {
  await field(app).fill(name);
  await press(app, 'Save');
  await expect(app.sheet()).toHaveCount(0);
};
const meals = async (app: App) => {
  await app.page.getByRole('button', { name: 'Recipes', exact: true }).click();
  return app.sheet().last();
};

const remove = async (app: App) => {
  await press(app, 'Remove meal');
  await expect(app.sheet()).toHaveCount(0);
};

test('tonight is under Today, and a new name is for that day only', async ({ app, page }) => {
  await app.open();
  await expect(line(app)).toHaveText('Dinner: Tacos');
  await line(app).click();
  await remove(app);
  // A day with no meal has no line.
  await expect(line(app)).toHaveCount(0);
  await place(app, 'Meals');
  await tap(app, 'Today');
  // From the Meals screen it is a meal already: no row asks what to add.
  await expect(when(app)).toHaveText('Dinner, Today');
  await expect(app.sheet().getByRole('group', { name: 'What to add' })).toHaveCount(0);
  await add(app, 'Lasagna');
  await expect(row(app, 'Today')).toContainText('DinnerLasagna');
  await expect(page.getByRole('region', { name: 'Meals' }).getByRole('group')).toHaveCount(14);
  // Words of your own are for that day only.
  await expect((await meals(app)).getByRole('button', { name: 'Lasagna' })).toHaveCount(0);
  await press(app, 'Close');
  await place(app, 'Calendar');
  await expect(line(app)).toHaveText('Dinner: Lasagna');
});

test('a recipe is found by its letters, becomes a card, and shows on the day sheet', async ({ app }) => {
  await start(app);
  await tap(app, 'Thu, Jan 14');
  // Tacos has chili powder: the letters of an ingredient find a recipe too.
  await field(app).fill('CHI');
  await expect(app.sheet().getByRole('group', { name: 'Found' }).locator('b')).toHaveText(['Chicken and rice', 'Tacos']);
  await press(app, 'Chicken and rice');
  // The choice is a card, and the field and the list are gone: nothing is there to tap by accident.
  await expect(card(app)).toContainText('Chicken and rice');
  await expect(field(app)).toHaveCount(0);
  await expect(app.sheet().locator('.title-line')).toHaveCount(0);
  await press(app, 'Save');
  await expect(row(app, 'Thu, Jan 14')).toContainText('Chicken and rice');
  await place(app, 'Calendar');
  await app.day('Thursday, January 14').click();
  await expect(app.sheet().getByRole('button', { name: 'Dinner: Chicken and rice' })).toBeVisible();
  await press(app, 'Close');
  // A past day is only text.
  await app.day('Tuesday, January 12').click();
  await expect(app.sheet().getByText('Dinner: Chicken and rice')).toBeVisible();
  await expect(app.sheet().getByRole('button', { name: /Dinner/ })).toHaveCount(0);
});

test('the same name makes no second meal, and a fixed choice makes none', async ({ app }) => {
  await start(app);
  await tap(app, 'Thu, Jan 14');
  await add(app, ' tacos ');
  await expect(row(app, 'Thu, Jan 14')).toContainText('Tacos');
  await tap(app, 'Sun, Jan 17');
  await add(app, 'eating out');
  await expect(row(app, 'Sun, Jan 17')).toContainText('Eating out');
  await expect((await meals(app)).locator('.title-line b')).toHaveText(['Chicken and rice', 'Tacos']);
});

test('"+ Add" can plan a dinner, says what it replaces, and makes no event', async ({ app, page }) => {
  await app.open();
  const friday = app.day('Friday, January 15');
  const before = await friday.getAttribute('aria-label');
  await friday.click();
  await press(app, '+ Add');
  const sheet = app.sheet();
  await sheet.getByLabel('Title').fill('Taco');
  await press(app, 'Meal');
  await expect(field(app)).toHaveValue('Taco');
  await expect(sheet.getByLabel(/^(Starts|Repeats|Place|Notes)/)).toHaveCount(0);
  await expect(sheet.getByText('Replaces Pizza')).toBeVisible();
  await press(app, 'Tacos');
  await press(app, 'Event');
  await expect(sheet.getByLabel('Title')).toHaveValue('Taco');
  await press(app, 'Meal');
  await expect(card(app)).toContainText('Tacos');
  await press(app, 'Save');
  await expect(sheet).toHaveCount(0);
  await expect(friday).toHaveAttribute('aria-label', before!);
  await place(app, 'Meals');
  await expect(row(app, 'Fri, Jan 15')).toContainText('Tacos');
  // An event that exists stays an event.
  await place(app, 'Calendar');
  await page.locator('.chip:visible').first().click();
  await expect(app.sheet().getByRole('button', { name: 'Meal', exact: true })).toHaveCount(0);
});

test('the form wants a name and a safe link, and Leftovers shows only its name', async ({ app }) => {
  await start(app);
  await tap(app, 'Thu, Jan 14');
  await press(app, 'Save');
  await expect(app.sheet().getByRole('alert')).toContainText('Write what the meal is');
  for (const bad of ['javascript:alert(1)', 'ftp://example.com/soup']) {
    await field(app).fill(bad);
    await press(app, 'Save');
    await expect(app.sheet().getByRole('alert')).toContainText('https');
  }
  await press(app, 'Close');
  await tap(app, 'Sat, Jan 16');
  await expect(app.sheet().getByRole('heading', { name: 'Leftovers' })).toBeVisible();
  await expect(app.sheet().getByRole('button')).toHaveText(['Close', 'Change', '']);
});

test('Remove can be undone, and the bar is in sight', async ({ app, page }) => {
  await start(app);
  await tap(app, 'Today');
  await remove(app);
  await expect(row(app, 'Today')).not.toContainText('Tacos');
  const undo = page.getByRole('button', { name: 'Undo', exact: true });
  expect(await undo.evaluate((el) => {
    const { left, width, top, height } = el.getBoundingClientRect();
    return document.elementFromPoint(left + width / 2, top + height / 2) === el;
  })).toBe(true);
  await undo.click();
  await expect(row(app, 'Today')).toContainText('Tacos');
});

test('a removed recipe is no choice, keeps its meal, and can come back', async ({ app }) => {
  await start(app);
  let all = await meals(app);
  await all.getByRole('button', { name: 'Tacos' }).click();
  if (app.isWall) return expect(app.sheet().last().getByRole('button', { name: 'Change' })).toHaveCount(0);
  await press(app, 'Change');
  await press(app, 'Remove recipe');
  await expect(app.sheet().last().getByRole('list', { name: 'About this recipe' })).toContainText('Removed');
  await press(app, 'Close');
  await expect(all.getByRole('button', { name: 'Tacos' })).toHaveCount(0);
  await press(app, 'Close');
  await expect(row(app, 'Today')).toContainText('Tacos');
  await tap(app, 'Thu, Jan 14');
  await expect(app.sheet().getByRole('button', { name: 'Tacos' })).toHaveCount(0);
  await press(app, 'Close');
  all = await meals(app);
  await press(app, 'Show removed');
  await press(app, 'Tacos');
  await press(app, 'Change');
  await press(app, 'Bring back');
  await press(app, 'Close');
  await expect(all.locator('.title-line b').getByText('Tacos', { exact: true })).toBeVisible();
});

test('a recipe gets a new name on its meals, and only a safe link of a web page', async ({ app }) => {
  if (app.isWall) return;
  await start(app);
  await (await meals(app)).getByRole('button', { name: 'Tacos' }).click();
  await press(app, 'Change');
  const sheet = app.sheet().last();
  await sheet.getByLabel('Name').fill('Pizza');
  await press(app, 'Save');
  await expect(sheet.getByRole('alert')).toContainText('already a recipe');
  await sheet.getByLabel('Name').fill('Fish tacos');
  await sheet.getByLabel('Recipe link').fill('javascript:alert(1)');
  await press(app, 'Save');
  await expect(sheet.getByRole('alert')).toContainText('https');
  await expect(sheet.getByLabel('Recipe link')).toHaveValue('javascript:alert(1)');
  await sheet.getByLabel('Recipe link').fill('example.com/fish');
  await press(app, 'Save');
  await expect(app.sheet().last().getByRole('link', { name: 'Open recipe' })).toHaveAttribute('href', 'https://example.com/fish');
  await press(app, 'Close');
  await press(app, 'Close');
  await expect(row(app, 'Today')).toContainText('Fish tacos');
  await tap(app, 'Today');
  await expect(app.sheet().getByRole('link', { name: 'Open recipe' })).toHaveAttribute('href', 'https://example.com/fish');
});

test('dinner is there for one person, with no connection, and after midnight', async ({ app, page, context }) => {
  await app.open();
  await page.getByRole('group', { name: 'Show', exact: true }).getByRole('button', { name: 'Sam' }).click();
  await expect(line(app)).toHaveText('Dinner: Tacos');
  await context.setOffline(true);
  await line(app).click();
  await remove(app);
  await place(app, 'Meals');
  await tap(app, 'Today');
  await press(app, 'Pizza');
  await press(app, 'Save');
  await place(app, 'Calendar');
  await expect(line(app)).toHaveText('Dinner: Pizza');
  await context.setOffline(false);
  await page.clock.setSystemTime(new Date('2027-01-15T00:01:00-08:00'));
  await page.clock.runFor(6000);
  await expect(line(app)).toHaveText('Dinner: Pizza');
  await page.clock.setSystemTime(new Date('2027-01-16T00:01:00-08:00'));
  await page.clock.runFor(6000);
  await expect(line(app)).toHaveText('Dinner: Leftovers');
  await place(app, 'Meals');
  await expect(row(app, 'Fri, Jan 29')).toBeVisible();
  if (!app.isWall) return;
  await page.clock.runFor(4 * 60_000);
  await expect(page.locator('.month')).toBeVisible();
});

// With `&meals` the demo has breakfast and dinner today, breakfast and lunch tomorrow, and a lunch of two days ago.
const LATELY = ['Leftovers', 'Pizza', 'Bagels', 'Sandwiches', 'Tacos', 'Oatmeal'];
test('a day shows each planned meal in the order of the day, and words of their own are choices', async ({ app }) => {
  await app.open('&meals');
  await expect(line(app)).toHaveText(['Breakfast: Oatmeal', 'Dinner: Tacos']);
  await place(app, 'Meals');
  await expect(row(app, 'Today').getByRole('button')).toHaveText(['BreakfastOatmeal', 'DinnerTacos', '+ Add meal']);
  // The first free kind: dinner before the others.
  await row(app, 'Thu, Jan 14').getByRole('button', { name: /Add meal/ }).click();
  await expect(when(app)).toHaveText('Dinner, Thu, Jan 14');
  // "Lately" has the last 6 different meals, the newest day first, and never all recipes.
  await expect(app.sheet().getByRole('group', { name: 'Lately' }).locator('b')).toHaveText(LATELY);
  await (await kinds(app)).getByRole('button', { name: 'Lunch' }).click();
  await expect(when(app)).toHaveText('Lunch, Thu, Jan 14');
  await expect(app.sheet().getByText('Replaces Sandwiches')).toBeVisible();
  // Words of their own from an older day are found by their letters.
  await field(app).fill('take');
  await press(app, 'Pizza take out');
  await press(app, 'Save');
  await expect(row(app, 'Thu, Jan 14').getByRole('button')).toHaveText(['BreakfastBagels', 'LunchPizza take out', '+ Add meal']);
  await expect((await meals(app)).locator('.title-line b')).toHaveText(['Chicken and rice', 'Tacos']);
});

test('a full day has no button for one more, and "Change" replaces one meal', async ({ app }) => {
  await app.open('&meals');
  await place(app, 'Meals');
  const today = row(app, 'Today');
  for (const [kind, name] of [['Lunch', 'Soup'], ['Other', 'Popcorn']] as const) {
    await today.getByRole('button', { name: /Add meal/ }).click();
    await (await kinds(app)).getByRole('button', { name: kind }).click();
    await add(app, name);
  }
  await expect(today.getByRole('button')).toHaveText(['BreakfastOatmeal', 'LunchSoup', 'DinnerTacos', 'OtherPopcorn']);
  await today.getByRole('button', { name: 'Soup' }).click();
  await expect(app.sheet().getByText('Lunch. Today')).toBeVisible();
  await press(app, 'Change');
  await expect(when(app)).toHaveText('Lunch, Today');
  await expect((await kinds(app)).getByRole('button', { name: 'Lunch' })).toHaveAttribute('aria-pressed', 'true');
  await expect(app.sheet().getByText('Replaces Soup')).toBeVisible();
  await field(app).fill('Grilled cheese');
  await press(app, 'Save');
  await expect(today.getByRole('button')).toHaveText(['BreakfastOatmeal', 'LunchGrilled cheese', 'DinnerTacos', 'OtherPopcorn']);
  await today.getByRole('button', { name: 'Oatmeal' }).click();
  await remove(app);
  await expect(today.getByRole('button')).toHaveText(['LunchGrilled cheese', 'DinnerTacos', 'OtherPopcorn', '+ Add meal']);
});

test('a wrong tap has a way back: the "x" of the card gives the field and its letters again', async ({ app }) => {
  await start(app);
  await tap(app, 'Thu, Jan 14');
  await press(app, 'Tacos');
  await expect(card(app)).toContainText('Tacos');
  await card(app).getByRole('button', { name: 'Choose another meal' }).click();
  await expect(card(app)).toHaveCount(0);
  await field(app).fill('Pizza night');
  // A name that no row has gets its own row, and makes no recipe.
  await press(app, 'Use "Pizza night"');
  await expect(card(app)).toContainText('Pizza night');
  await card(app).getByRole('button', { name: 'Choose another meal' }).click();
  await expect(field(app)).toHaveValue('Pizza night');
  await expect(app.sheet().getByRole('alert')).toHaveCount(0);
  await press(app, 'Use "Pizza night"');
  expect((await new AxeBuilder({ page: app.page }).include('.sheet').analyze()).violations.map((v) => `${v.id}: ${v.nodes[0]?.html}`)).toEqual([]);
  await press(app, 'Save');
  await expect(row(app, 'Thu, Jan 14')).toContainText('Pizza night');
  await expect((await meals(app)).locator('.title-line b')).toHaveText(['Chicken and rice', 'Tacos']);
});

// With `&recipes` the demo has a recipe bank with more than 12 recipes.
test('with many recipes the form shows 6 and counts the others, and a link has one row', async ({ app }) => {
  await app.open('&recipes');
  await place(app, 'Meals');
  await tap(app, 'Thu, Jan 14');
  await expect(app.sheet().getByRole('group', { name: 'Lately' }).locator('.title-line')).not.toHaveCount(0);
  expect(await app.sheet().getByRole('group', { name: 'Lately' }).locator('.title-line').count()).toBeLessThanOrEqual(6);
  await field(app).fill('a');
  await expect(app.sheet().getByRole('group', { name: 'Found' }).locator('.food-mark[style]')).toHaveCount(6);
  await expect(app.sheet().getByText(/^\d+ more recipes?$/)).toBeVisible();
  expect(await crowded(app.sheet().locator('.sheet-body'), app.isWall)).toEqual([]);
  await field(app).fill('https://www.example.com/recipes/easy-pho-recipe');
  await expect(app.sheet().locator('.title-line b')).toHaveText([app.isWall ? 'Use the link from example.com' : 'Get the recipe from example.com']);
  await press(app, /example\.com/);
  await expect(card(app)).toContainText('Recipe from example.com');
});
