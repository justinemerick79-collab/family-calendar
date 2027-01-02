import AxeBuilder from '@axe-core/playwright';
import { expect, test, type App } from './app';

// The demo has a checked recipe of 6 steps for Tacos, which is tonight. Its reader needs 1.5 seconds and never costs money.
const button = (app: App, name: string | RegExp) => app.page.getByRole('button', { name, exact: true });
/** A button, or a row of a list by its title: the name of a row has its second line too. */
const inSheet = (app: App, name: string) => app.sheet().last().getByRole('button', { name, exact: true }).or(app.sheet().last().locator('.title-line > :first-child').filter({ has: app.page.locator('b').getByText(name, { exact: true }) })).first();
const tonight = (app: App) => app.page.locator('.sidebar .dinner-line').click();
/** Opens tonight's recipe. Nothing more to tap. */
const cook = async (app: App) => {
  await app.open();
  await tonight(app);
};
const steps = (app: App) => app.sheet().getByRole('list', { name: 'Instructions' });
const step = (app: App, n: number) => steps(app).getByRole('listitem').nth(n - 1);
const box = (app: App, n: number) => step(app, n).getByRole('checkbox');
const strip = (app: App) => app.page.locator('.timers button');
const meal = async (app: App, name: string, link?: string) => {
  await app.open();
  await app.page.getByRole('navigation', { name: 'Sections' }).getByRole('button', { name: 'Meals', exact: true }).click();
  await button(app, 'Recipes').click();
  await inSheet(app, name).click();
  // The wall only reads and cooks.
  if (app.isWall) return;
  await inSheet(app, 'Change').click();
  if (link !== undefined) await app.sheet().last().getByLabel('Recipe link').fill(link);
};
const read = async (app: App) => {
  await inSheet(app, 'Get recipe').click();
  await expect(app.sheet().last().getByRole('status')).toContainText('Reading the recipe');
  await app.page.clock.runFor(2000);
};
/** Plans a saved meal for an empty day in "Dinner", and opens it. */
const plan = async (app: App, day: string, name: string) => {
  const row = app.page.getByRole('region', { name: 'Meals' }).getByRole('group', { name: day }).getByRole('button').first();
  await row.click();
  await app.sheet().getByLabel('Recipe, name or link').fill(name);
  await inSheet(app, name).click();
  await inSheet(app, 'Save').click();
  await row.click();
};
const axe = async (app: App) => {
  const { violations } = await new AxeBuilder({ page: app.page }).analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes[0]?.html}`)).toEqual([]);
};

test('one tap shows the ingredients and the steps on one page, and with no tick every step looks the same', async ({ app, page }) => {
  await cook(app);
  await axe(app);
  await expect(app.sheet().getByRole('heading', { name: 'Ingredients' })).toBeInViewport({ ratio: 1 });
  await expect(steps(app).getByRole('listitem')).toHaveCount(6);
  // No tabs, and nothing to tick first: no step is faded or has the frame, and no title counts.
  await expect(app.sheet().locator('.segmented')).toHaveCount(0);
  await expect(steps(app).locator('.next')).toHaveCount(0);
  await expect(steps(app).getByRole('checkbox', { checked: true })).toHaveCount(0);
  await expect(app.sheet().getByRole('heading', { name: 'Instructions' })).toHaveText('Instructions');
  await expect(app.sheet().getByRole('heading', { name: 'Ingredients' })).toHaveText('IngredientsServes 4');
  await expect(app.sheet().getByRole('button', { name: /^(Cook|Move|Clear|Leftovers|Eating out|Pizza)$/ })).toHaveCount(0);
  await expect(app.sheet().getByRole('textbox')).toHaveCount(0);
  await expect(step(app, 4)).toContainText('½ cup tomato sauce');
  await expect(step(app, 4).locator('b')).toHaveText(['tomato sauce']);
  const list = app.sheet().getByRole('region', { name: 'Ingredients' });
  await expect(list.getByRole('listitem')).toHaveCount(8);
  await expect(list.getByRole('checkbox')).toHaveCount(8);
  await inSheet(app, 'Close').click();
  await tonight(app);
  await expect(step(app, 1)).toBeVisible();
  await expect(page.getByRole('region', { name: 'Ingredients' })).toBeVisible();
});

test('a tick on an ingredient and on a step stays for 4 hours, and the titles count only then', async ({ app, page }) => {
  await cook(app);
  const list = app.sheet().getByRole('region', { name: 'Ingredients' });
  await list.getByRole('checkbox', { name: '1 pound ground beef' }).click();
  await list.getByRole('checkbox', { name: '12 corn tortillas' }).click();
  await expect(app.sheet().getByRole('heading', { name: 'Ingredients' })).toHaveText('Ingredients2 of 8 ready');
  await box(app, 1).click();
  await expect(app.sheet().getByRole('heading', { name: 'Instructions' })).toHaveText('InstructionsStep 2 of 6');
  await expect(steps(app).locator('.next')).toHaveText(/^2Add 1 pound/);
  await axe(app);
  // A tick out of order: the step that is next is the first open one.
  await box(app, 3).click();
  await expect(steps(app).locator('.next')).toHaveText(/^2Add 1 pound/);
  await inSheet(app, 'Close').click();
  await page.clock.fastForward(3 * 3600_000);
  await tonight(app);
  await expect(list.getByRole('checkbox', { checked: true })).toHaveCount(2);
  await expect(steps(app).getByRole('checkbox', { checked: true })).toHaveCount(2);
  await inSheet(app, 'Close').click();
  await page.clock.fastForward(2 * 3600_000);
  await tonight(app);
  await expect(app.sheet().getByRole('checkbox', { checked: true })).toHaveCount(0);
  await expect(app.sheet().getByRole('heading', { name: 'Instructions' })).toHaveText('Instructions');
});

test('a tick brings the next open step to the top, and a second tap takes it away', async ({ app, page }) => {
  // Low, so that the list is longer than the screen on the wall too.
  if (app.isWall) await page.setViewportSize({ width: 3440, height: 900 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await cook(app);
  /** The space between the top of the page of the window and a step. */
  const below = async (n: number) => {
    const [body, item] = [await app.sheet().locator('.sheet-body').boundingBox(), await step(app, n).boundingBox()];
    return item!.y - body!.y;
  };
  // Near the top edge, where a browser can round by a part of a pixel.
  const isNext = (n: number) => expect.poll(() => below(n).then((space) => space > -1 && space < 40)).toBe(true);
  await box(app, 1).click();
  await box(app, 2).click();
  await isNext(3);
  const before = await below(3);
  await box(app, 3).click();
  await box(app, 3).click();
  await expect(box(app, 3)).not.toBeChecked();
  // Out of order: step 1 again goes past the finished step 2.
  await box(app, 1).click();
  await expect(box(app, 1)).not.toBeChecked();
  await box(app, 1).click();
  await isNext(3);
  expect(Math.abs((await below(3)) - before)).toBeLessThan(2);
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
  if (app.isWall) await expect(strip(app).first()).toBeAttached();
  // On a phone it would cover the words.
  else await expect(strip(app).first()).toBeHidden();
  await step(app, 6).scrollIntoViewIfNeeded();
  await box(app, 6).click({ trial: true });

  // The controls change only the timer that was tapped.
  await step(app, 4).getByRole('button').click();
  await expect(app.sheet().last()).toContainText('Tacos, step 4');
  await axe(app);
  await inSheet(app, 'Pause').click();
  await inSheet(app, 'Make small').click();
  await page.clock.runFor(60_000);
  await expect(step(app, 4)).toContainText('Paused');
  await expect(step(app, 4)).toContainText(/20:00|19:5\d/);
  await expect(step(app, 2)).toContainText(/6:00|5:5\d/);
  await page.reload();
  await tonight(app);
  await expect(step(app, 2)).toContainText(/6:00|5:5\d/);
  await expect(step(app, 4)).toContainText('Paused');
  await step(app, 4).getByRole('button').click();
  await inSheet(app, 'Stop').click();
  await expect(step(app, 4).getByRole('button')).toHaveText('Start 20 min timer');
  await expect(strip(app)).toHaveCount(1);
});

test('two timers that end together both call, and a missed one still shows at its step', async ({ app, page }) => {
  await cook(app);
  await step(app, 2).getByRole('button').click();
  // A tick does not stop the timer.
  await box(app, 2).click();
  await page.clock.runFor(7 * 60_000 + 10_000);
  await step(app, 3).getByRole('button', { name: 'Start 1 min timer' }).click();
  await box(app, 3).click();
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

test('the ticks stay for a reload and the recipe for a long wait, and after 4 hours the ticks are gone', async ({ app, page }) => {
  await cook(app);
  await box(app, 1).click();
  await box(app, 2).click();
  await page.reload();
  await tonight(app);
  await expect(steps(app).getByRole('checkbox', { checked: true })).toHaveCount(2);
  await page.clock.fastForward(30 * 60_000);
  await expect(steps(app)).toBeVisible();
  if (app.isWall) {
    await page.clock.fastForward(31 * 60_000);
    await expect(app.sheet()).toHaveCount(0);
    await expect(page.locator('.month')).toBeVisible();
  }
  await page.clock.setSystemTime(new Date('2027-01-13T13:00:00-08:00'));
  await page.reload();
  await tonight(app);
  await expect(steps(app).getByRole('checkbox', { checked: true })).toHaveCount(0);
});

test('a reading is checked, corrected and saved, and only then the steps show', async ({ app, page }) => {
  await meal(app, 'Chicken and rice');
  // The wall never gets or changes a recipe.
  if (app.isWall) return expect(app.sheet().last().getByRole('button', { name: /recipe|change/i })).toHaveCount(0);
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
  await expect(inSheet(app, 'Ingredients and steps')).toBeVisible();
  for (let i = 0; i < 3; i++) await inSheet(app, 'Close').click();

  await plan(app, 'Thu, Jan 14', 'Chicken and rice');
  await expect(app.sheet().getByRole('region', { name: 'Ingredients' }).getByRole('listitem')).toHaveText(['6 bone-in chicken thighs', '2 cups long-grain rice', '2 tablespoons olive oil']);
  await step(app, 4).getByRole('button', { name: 'Start 90 min timer' }).click();
  await expect(step(app, 4)).toContainText('1:30:00');
});

test('a recipe that needs a check has no steps yet, and Discard keeps the old one', async ({ app, page }) => {
  if (app.isWall) return;
  await meal(app, 'Tacos');
  await inSheet(app, 'Get recipe again').click();
  await page.clock.runFor(2000);
  await expect(app.sheet().last().getByLabel('Ingredient 1', { exact: true })).toHaveValue('6 bone-in chicken thighs');
  await inSheet(app, 'Discard').click();
  await inSheet(app, 'Ingredients and steps').click();
  await expect(app.sheet().last().getByLabel('Ingredient 1', { exact: true })).toHaveValue('1 pound ground beef');
  for (let i = 0; i < 3; i++) await inSheet(app, 'Close').click();
  await inSheet(app, 'Chicken and rice').click();
  await read(app);
  for (let i = 0; i < 3; i++) await inSheet(app, 'Close').click();
  await plan(app, 'Thu, Jan 14', 'Chicken and rice');
  await expect(inSheet(app, 'Check recipe')).toBeVisible();
  await expect(steps(app)).toHaveCount(0);
  await expect(app.sheet().getByRole('region', { name: 'Ingredients' })).toHaveCount(0);
});

/** Opens "+ Add recipe" in the recipe bank. */
const adding = async (app: App, options = '') => {
  await app.open(options);
  await app.page.getByRole('navigation', { name: 'Sections' }).getByRole('button', { name: 'Meals', exact: true }).click();
  await button(app, 'Recipes').click();
  await inSheet(app, '+ Add recipe').click();
};

test('a link that a site does not let the reader open says why, and the pasted text works', async ({ app, page }) => {
  if (app.isWall) return;
  await adding(app);
  // With a link, the link is the only field.
  await expect(app.sheet().last().getByRole('textbox')).toHaveCount(1);
  await app.sheet().last().getByLabel('Recipe link').fill('example.com/blocked');
  await inSheet(app, 'Get recipe').click();
  await expect(app.sheet().last().getByRole('heading', { name: 'Blocked' })).toBeVisible();
  await page.clock.runFor(2000);
  await expect(app.sheet().last().getByRole('list', { name: 'About this recipe' })).toContainText('Recipe not read');
  await inSheet(app, 'Get recipe').click();
  const sheet = app.sheet().last();
  await expect(sheet.getByRole('alert')).toHaveText('This site does not let AI readers open its pages.');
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
  await expect(steps(app)).toBeVisible();
  await inSheet(app, 'Change').click();
  await expect(app.sheet().last().getByLabel('Recipe link')).toHaveValue('https://example.com/blocked');
  await expect(inSheet(app, 'Ingredients and steps')).toBeVisible();
});

test('the daily limit says so, and a recipe with no link starts with pasted text', async ({ app }) => {
  if (app.isWall) return;
  await adding(app);
  await app.sheet().last().getByLabel('Recipe link').fill('example.com/limit');
  await inSheet(app, 'Get recipe').click();
  await inSheet(app, 'Get recipe').click();
  await expect(app.sheet().last().getByRole('alert')).toContainText('enough for today');
  await inSheet(app, 'Close').click();
  await inSheet(app, 'Change').click();
  await app.sheet().last().getByLabel('Recipe link').fill('');
  await inSheet(app, 'Get recipe').click();
  await expect(app.sheet().last().getByLabel('Paste the recipe here')).toBeVisible();
});

test('a new recipe from a link gets its name and its group from the reader, and a link is saved one time', async ({ app, page }) => {
  if (app.isWall) return;
  await adding(app);
  await inSheet(app, 'Get recipe').isDisabled();
  await app.sheet().last().getByLabel('Recipe link').fill('https://example.com/tacos');
  await inSheet(app, 'Get recipe').click();
  await expect(app.sheet().last().getByRole('alert')).toHaveText('This link is saved as Tacos.');
  await app.sheet().last().getByLabel('Recipe link').fill('example.com/recipes/easy-pho-recipe');
  await inSheet(app, 'Get recipe').click();
  await page.clock.runFor(2000);
  await expect(app.sheet().last().getByRole('heading', { name: 'Chicken pho' })).toBeVisible();
  await expect(app.sheet().last().getByRole('list', { name: 'About this recipe' }).getByRole('listitem')).toHaveText(['Soups and salads', 'Serves 4', 'From example.com', 'Not checked']);
  await expect(steps(app)).toBeVisible();
  await inSheet(app, 'Close').click();
  await expect(app.sheet().getByRole('region', { name: 'Soups and salads' }).locator('.title-line b')).toHaveText(['Chicken pho']);
});

test('a recipe by hand needs no connection, shows at once, and can be planned', async ({ app, context }) => {
  if (app.isWall) return;
  await adding(app);
  await context.setOffline(true);
  await inSheet(app, 'Write it myself').click();
  const form = app.sheet().last();
  await form.getByLabel('Name').fill('Pancakes');
  await form.getByRole('group', { name: 'Group' }).getByRole('button', { name: 'Breakfast' }).click();
  await form.getByLabel(/^Ingredients/).fill('- 2 eggs\n- 1.5 cups flour');
  await inSheet(app, 'Save recipe').isDisabled();
  await form.getByLabel(/^Steps/).fill('1. Mix.\n2. Fry 2 minutes on each side.');
  await inSheet(app, 'Save recipe').click();
  const page = app.sheet().last();
  await expect(page.getByRole('list', { name: 'About this recipe' }).getByRole('listitem')).toHaveText(['Breakfast']);
  await expect(page.getByRole('region', { name: 'Ingredients' }).getByRole('listitem')).toHaveText(['2 eggs', '1.5 cups flour']);
  await expect(steps(app).getByRole('listitem')).toHaveCount(2);
  await inSheet(app, 'Plan for a day').click();
  await expect(app.sheet().getByRole('group', { name: 'Chosen meal' })).toContainText('Pancakes');
  await expect(app.sheet().getByText('Replaces Tacos')).toBeVisible();
  await inSheet(app, 'Save').click();
  await expect(app.page.getByRole('region', { name: 'Meals' }).getByRole('group', { name: 'Today' })).toContainText('Pancakes');
});

test('a recipe shows its ingredients and its steps at once, and the wall only reads', async ({ app }) => {
  await meal(app, 'Tacos');
  if (!app.isWall) await inSheet(app, 'Close').click();
  const page = app.sheet().last();
  await expect(page.getByRole('region', { name: 'Ingredients' }).getByRole('listitem').first()).toHaveText('1 pound ground beef');
  await expect(page.getByRole('region', { name: 'Ingredients' }).getByRole('listitem')).toHaveCount(8);
  await expect(steps(app).getByRole('listitem')).toHaveCount(6);
  await expect(page.getByRole('group', { name: 'Recipe' })).toHaveCount(0);
  await axe(app);
  // A person can cook from here.
  await box(app, 1).click();
  await expect(box(app, 1)).toBeChecked();
  await expect(page.getByRole('button', { name: 'Change' })).toHaveCount(app.isWall ? 0 : 1);
  await inSheet(app, 'Close').click();
  await expect(inSheet(app, '+ Add recipe')).toHaveCount(app.isWall ? 0 : 1);
  await expect(app.sheet().getByLabel('Search')).toHaveCount(0);
});

test('a large bank is in groups, the search reads names and ingredients, and a parent moves a recipe', async ({ app }) => {
  await app.open('&recipes');
  await app.page.getByRole('navigation', { name: 'Sections' }).getByRole('button', { name: 'Meals', exact: true }).click();
  await button(app, 'Recipes').click();
  const bank = app.sheet();
  await expect(bank.getByRole('heading', { level: 3 })).toHaveText(['Breakfast2', 'Mains3', 'Sides2', 'Soups and salads2', 'Baking and desserts1', 'Snacks and drinks1', 'Other2']);
  await bank.getByLabel('Search').fill('chick');
  // "Tomato soup" has chicken stock.
  await expect(bank.locator('.title-line b')).toHaveText(['Tomato soup', 'Chicken and rice']);
  await bank.getByLabel('Search').fill('zzz');
  await expect(bank.getByText('No recipe with these letters.')).toBeVisible();
  await bank.getByLabel('Search').fill('taco');
  if (app.isWall) return;
  await inSheet(app, 'Tacos').click();
  await inSheet(app, 'Change').click();
  await app.sheet().last().getByRole('group', { name: 'Group' }).getByRole('button', { name: 'Mains' }).click();
  await inSheet(app, 'Save').click();
  await inSheet(app, 'Close').click();
  await bank.getByLabel('Search').fill('');
  await expect(bank.getByRole('region', { name: 'Mains' }).locator('.title-line b')).toHaveText(['Beef stew', 'Lasagna', 'Salmon and peas', 'Tacos']);
});

test('with no connection a person can cook and tick, and cannot get a recipe', async ({ app, page, context }) => {
  await app.open();
  await app.page.getByRole('navigation', { name: 'Sections' }).getByRole('button', { name: 'Meals', exact: true }).click();
  await context.setOffline(true);
  await plan(app, 'Thu, Jan 14', 'Chicken and rice');
  if (!app.isWall) await expect(inSheet(app, 'Get recipe')).toBeDisabled();
  await inSheet(app, 'Close').click();
  await page.getByRole('region', { name: 'Meals' }).getByRole('group', { name: 'Today' }).getByRole('button').first().click();
  await box(app, 2).click();
  await expect(box(app, 2)).toBeChecked();
});

const dinners = (app: App) => app.page.getByRole('region', { name: 'Meals' });
const paste = async (app: App, text: string) => {
  await app.open();
  await app.page.getByRole('navigation', { name: 'Sections' }).getByRole('button', { name: 'Meals', exact: true }).click();
  await dinners(app).getByRole('group', { name: 'Thu, Jan 14' }).getByRole('button').first().click();
  await app.sheet().getByLabel('Recipe, name or link').fill(text);
  await inSheet(app, 'Save').click();
};

test('a pasted link becomes a dinner with a name and a recipe, with no other tap', async ({ app, page }) => {
  // Long links were cut at 60 characters before.
  await paste(app, `https://example.com/recipes/2024/easy-pho-recipe/?from=${'x'.repeat(80)}`);
  const day = dinners(app).getByRole('group', { name: 'Thu, Jan 14' }).getByRole('button').first();
  await expect(day).toContainText('Easy pho');
  if (app.isWall) return expect(day).not.toContainText('Reading');
  await expect(day).toContainText('Reading the recipe');
  await axe(app);
  await page.clock.runFor(2000);
  await expect(day).toHaveText(/Chicken pho$/);
  await day.click();
  await expect(app.sheet().getByText('From example.com. Not checked')).toBeVisible();
  await expect(step(app, 1)).toBeVisible();
});

test('a pasted link that needs a person says so, and keeps a name that came with it', async ({ app, page }) => {
  if (app.isWall) return;
  await paste(app, 'Sunday roast https://example.com/roast');
  await page.clock.runFor(2000);
  const day = dinners(app).getByRole('group', { name: 'Thu, Jan 14' }).getByRole('button').first();
  await expect(day).toContainText('Sunday roastCheck the recipe');
  await day.click();
  await inSheet(app, 'Remove meal').click();
  await day.click();
  await app.sheet().getByLabel('Recipe, name or link').fill('https://example.com/blocked');
  await inSheet(app, 'Save').click();
  await page.clock.runFor(2000);
  await expect(day).toContainText('BlockedRecipe not read');
});

test('Save on a recipe reads its link, also one that was saved before', async ({ app, page }) => {
  if (app.isWall) return;
  await meal(app, 'Chicken and rice');
  await inSheet(app, 'Save').click();
  await inSheet(app, 'Close').click();
  await expect(inSheet(app, 'Chicken and rice Reading the recipe')).toBeVisible();
  await page.clock.runFor(2000);
  await expect(inSheet(app, 'Chicken and rice Check the recipe')).toBeVisible();
  await inSheet(app, 'Tacos').click();
  await inSheet(app, 'Change').click();
  await app.sheet().last().getByLabel('Recipe link').fill('https://example.com/pho');
  await inSheet(app, 'Save').click();
  await page.clock.runFor(2000);
  // A person gave this name, so it stays.
  await expect(app.sheet().last().getByRole('heading', { name: 'Tacos' })).toBeVisible();
  await expect(app.sheet().last().getByRole('list', { name: 'About this recipe' })).toContainText('Not checked');
});
