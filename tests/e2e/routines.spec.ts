import { expect, test, type App } from './app';

// The demo child has a morning routine with 5 steps, 2 of them done, and an evening routine. The child has 3 stars.
const alex = (app: App) => app.page.getByRole('region', { name: 'Tasks' }).getByRole('group', { name: 'Alex' });
const step = (app: App, name: string) => alex(app).getByRole('checkbox', { name, exact: true });
const press = (app: App, name: string) => app.sheet().getByRole('button', { name, exact: true }).click();
const row = (app: App, name: RegExp) => alex(app).getByRole('button', { name });
const start = async (app: App) => {
  await app.open('&routines');
  await app.openList('Tasks');
};
const at = async (app: App, time: string) => {
  await app.page.clock.setSystemTime(new Date(`2027-01-13T${time}:00-08:00`));
  await app.page.clock.runFor(6000);
};
const newRoutine = async (app: App) => {
  await app.page.getByRole('button', { name: 'Add task' }).click();
  await press(app, 'Routine');
};
const addStep = async (app: App, text: string) => {
  await app.sheet().getByLabel('Add a step').fill(text);
  await press(app, 'Add');
};

test('the routine for now is open at the next step, and the others are one line', async ({ app }) => {
  await start(app);
  await expect(alex(app)).toContainText('2 of 5');
  await expect(alex(app).locator('.next')).toHaveText('Eat breakfast');
  await expect(row(app, /^Evening/)).toContainText('4 steps');
  await expect(step(app, 'Take a bath')).toHaveCount(0);
  // Any order is good.
  await step(app, 'Pack the backpack').click();
  await expect(step(app, 'Pack the backpack')).toBeChecked();
  await expect(alex(app).locator('.next')).toHaveText('Eat breakfast');
});

test('all steps give the stars at once, a second tap takes them back, and a finished routine folds', async ({ app, page }) => {
  await start(app);
  for (const name of ['Eat breakfast', 'Brush teeth']) await step(app, name).click();
  await expect(row(app, /^Stars/)).toContainText('3 stars');
  await step(app, 'Pack the backpack').click();
  await expect(row(app, /^Stars/)).toContainText('4 stars');
  await step(app, 'Pack the backpack').click();
  await expect(row(app, /^Stars/)).toContainText('3 stars');
  await step(app, 'Pack the backpack').click();
  await page.clock.runFor(11_000);
  await expect(row(app, /^Morning/)).toContainText('All done');
  await expect(step(app, 'Make the bed')).toHaveCount(0);
  await row(app, /^Stars/).click();
  await expect(app.sheet()).toContainText('Morning routine');
});

test('after noon an open routine is one quiet line, which can still be finished', async ({ app, page }) => {
  await start(app);
  await at(app, '12:15');
  const morning = row(app, /^Morning/);
  await expect(morning).toContainText('2 of 5');
  await expect(morning).not.toContainText('Overdue');
  await morning.click();
  await step(app, 'Eat breakfast').click();
  await expect(step(app, 'Eat breakfast')).toBeChecked();
  // A check keeps it open, because someone is doing it. Then it folds by itself.
  await page.clock.runFor(130_000);
  await expect(step(app, 'Brush teeth')).toBeVisible();
  await at(app, '12:40');
  await expect(step(app, 'Brush teeth')).toHaveCount(0);
  await at(app, '17:00');
  await expect(step(app, 'Take a bath')).toBeVisible();
});

test('a person with only a later routine left is done for now', async ({ app, page }) => {
  await start(app);
  for (const box of [/library/, /cat/, /table/, /breakfast/, /teeth/, /backpack/]) await alex(app).getByRole('checkbox', { name: box }).click();
  await page.clock.runFor(11_000);
  const name = row(app, /done for now/);
  await expect(name).toBeVisible();
  await expect(alex(app).getByRole('checkbox')).toHaveCount(0);
  await at(app, '17:00');
  await expect(step(app, 'Take a bath')).toBeVisible();
});

test('one tap completes a routine, and Undo opens only what that tap checked', async ({ app, page }) => {
  await start(app);
  const sam = page.getByRole('region', { name: 'Tasks' }).getByRole('group', { name: 'Sam' });
  for (const box of await sam.getByRole('checkbox').all()) await box.click();
  await page.clock.runFor(6000);
  // The steps stay where they are when the button goes away.
  const place = () => step(app, 'Make the bed').evaluate((el) => el.getBoundingClientRect().top - el.closest('.routine')!.getBoundingClientRect().top);
  const before = await place();
  await row(app, /^Complete Morning/).click();
  await expect(alex(app).locator('.routine').first()).toContainText('All done');
  expect(await place()).toBeCloseTo(before, 0);
  await expect(row(app, /^Complete Morning/)).toHaveCount(0);
  await expect(row(app, /^Stars/)).toContainText('4 stars');
  // The finished column of another person does not open for it.
  await expect(sam.getByRole('checkbox')).toHaveCount(0);
  await page.getByRole('button', { name: 'Undo', exact: true }).click();
  await expect(alex(app)).toContainText('2 of 5');
  await expect(step(app, 'Get dressed')).toBeChecked();
  await expect(step(app, 'Eat breakfast')).not.toBeChecked();
  await expect(row(app, /^Stars/)).toContainText('3 stars');
  await row(app, /^Complete Morning/).click();
  await page.clock.runFor(11_000);
  await expect(row(app, /^Morning/)).toContainText('All done');
  await expect(page.getByRole('button', { name: 'Undo', exact: true })).toHaveCount(0);
});

test('a routine from this morning can be completed in the evening, for one child only', async ({ app, page }) => {
  await start(app);
  await newRoutine(app);
  for (const name of ['Sam', 'Alex']) await press(app, name);
  for (const text of ['Zzz', 'Find the keys']) await addStep(app, text);
  await press(app, 'Save');
  await at(app, '18:00');
  await row(app, /^Morning/).click();
  // Two routines for the same morning are one here, so both are done.
  await row(app, /^Complete Morning/).click();
  await expect(row(app, /^Morning/).or(alex(app).locator('.routine').first())).toContainText('All done');
  await expect(row(app, /^Stars/)).toContainText('5 stars');
  const sam = page.getByRole('region', { name: 'Tasks' }).getByRole('group', { name: 'Sam' });
  await expect(sam.locator('.routine')).toContainText('2 steps');
});

test('a routine that is done early stays in sight, and a check opens no finished column of another person', async ({ app, page }) => {
  await start(app);
  const sam = page.getByRole('region', { name: 'Tasks' }).getByRole('group', { name: 'Sam' });
  for (const box of await sam.getByRole('checkbox').all()) await box.click();
  await page.clock.runFor(6000);
  await expect(sam.getByRole('checkbox')).toHaveCount(0);
  for (const box of [/library/, /cat/, /table/, /breakfast/, /teeth/, /backpack/]) await alex(app).getByRole('checkbox', { name: box }).click();
  await expect(sam.getByRole('checkbox')).toHaveCount(0);
  await row(app, /^Evening/).click();
  await page.clock.runFor(20_000);
  await step(app, 'Take a bath').click();
  await page.clock.runFor(20_000);
  await expect(step(app, 'Take a bath')).toBeChecked();
  await page.clock.runFor(130_000);
  await expect(alex(app).getByRole('checkbox')).toHaveCount(0);
});

test('a change between chore and routine loses no words', async ({ app }) => {
  await start(app);
  await app.page.getByRole('button', { name: 'Add task' }).click();
  await app.sheet().getByLabel('Chore', { exact: true }).fill('Rake the leaves');
  await press(app, 'Routine');
  await expect(app.sheet()).toHaveCount(1);
  await expect(app.sheet()).toBeVisible();
  await addStep(app, 'Get dressed');
  await press(app, 'Chore');
  await expect(app.sheet().getByLabel('Chore', { exact: true })).toHaveValue('Rake the leaves');
  await press(app, 'Routine');
  await expect(app.sheet()).toContainText('Get dressed');
  // Close, and the next new task is empty. The page behind it can be used again.
  await press(app, 'Close');
  await newRoutine(app);
  await expect(app.sheet()).not.toContainText('Get dressed');
});

test('a new routine keeps its order and drawings, and each child or adult has their own steps', async ({ app, page }) => {
  await start(app);
  await newRoutine(app);
  const save = app.sheet().getByRole('button', { name: 'Save' });
  await expect(save).toBeDisabled();
  await press(app, 'Sam');
  await expect(app.sheet().getByRole('group', { name: 'Stars when all steps are done' })).toHaveCount(0);
  await press(app, 'Alex');
  await press(app, 'School days');
  for (const text of ['Zzz', 'Find the keys', 'Put on shoes']) await addStep(app, text);
  await press(app, 'Move Put on shoes up');
  await expect(app.sheet().getByRole('button', { name: 'Move Zzz up' })).toBeDisabled();
  await press(app, 'Change Zzz');
  await app.sheet().getByLabel('Step', { exact: true }).fill('Walk outside');
  await press(app, 'coat');
  await press(app, 'Change Find the keys');
  await press(app, 'Remove step');
  // Words that were not added yet are saved too.
  await app.sheet().getByLabel('Add a step').fill('Lock the door');
  await save.click();
  await expect(app.sheet()).toBeHidden();

  const sam = page.getByRole('region', { name: 'Tasks' }).getByRole('group', { name: 'Sam' });
  await expect(sam.locator('.routine li')).toHaveText(['Walk outside', 'Put on shoes', 'Lock the doorL']);
  await expect(sam.locator('.routine li svg')).toHaveCount(2);
  for (const box of await sam.locator('.routine').getByRole('checkbox').all()) await box.click();
  await expect(sam.locator('.routine')).toContainText('All done');
  await expect(sam).not.toContainText(/star/i);
  await expect(step(app, 'Walk outside')).not.toBeChecked();
  // It is a second one for the child's morning, so both are under one name.
  await expect(alex(app).locator('.routine').first()).toContainText('2 of 8');
  await page.getByRole('button', { name: 'All tasks' }).click();
  await expect(app.sheet().getByRole('button', { name: /School days · 3 steps/ })).toBeVisible();
});

test('a change of the steps keeps what is done, and a routine can be removed, with Undo', async ({ app, page }) => {
  await start(app);
  for (const name of ['Eat breakfast', 'Brush teeth']) await step(app, name).click();
  await page.getByRole('button', { name: 'All tasks' }).click();
  await app.sheet().getByRole('button', { name: /Morning routine/ }).click();
  await press(app, 'Change Pack the backpack');
  await press(app, 'Remove step');
  await press(app, 'Save');
  await press(app, 'Close');
  // The open step was the last one.
  await expect(row(app, /^Stars/)).toContainText('4 stars');
  await page.getByRole('button', { name: 'All tasks' }).click();
  await app.sheet().getByRole('button', { name: /Evening routine/ }).click();
  await press(app, 'Remove routine');
  await expect(app.sheet()).toHaveCount(0);
  await expect(row(app, /^Evening/)).toHaveCount(0);
  await page.getByRole('button', { name: 'Undo', exact: true }).click();
  await expect(row(app, /^Evening/)).toBeVisible();
});

test('the next day starts clean, and steps work with no connection', async ({ app, page, context }) => {
  await start(app);
  await context.setOffline(true);
  await step(app, 'Eat breakfast').click();
  await expect(step(app, 'Eat breakfast')).toBeChecked();
  await context.setOffline(false);
  await page.clock.setSystemTime(new Date('2027-01-14T07:00:00-08:00'));
  await page.clock.runFor(6000);
  await expect(alex(app)).toContainText('0 of 5');
});

test('everyone stands in one row on the wall, which scrolls only when it is full, and in one column on a phone', async ({ app, page }) => {
  await app.open('&routines');
  const go = (name: string) => page.getByRole('navigation', { name: 'Sections' }).getByRole('button', { name }).click();
  const add = async (names: string[]) => {
    await go('Calendar');
    await page.getByRole('button', { name: 'Settings' }).click();
    for (const name of names) {
      await page.getByRole('button', { name: 'Add person' }).click();
      const person = page.getByRole('dialog', { name: 'Add person' });
      await person.getByLabel('Name').fill(name);
      await person.getByRole('button', { name: 'Child', exact: true }).click();
      await person.getByRole('button', { name: 'Save' }).click();
    }
    await page.getByRole('dialog', { name: 'Settings' }).getByRole('button', { name: 'Close' }).click();
  };
  const row = page.locator(app.isWall ? '.board .chore-groups' : '.chore-groups');
  const hidden = () => row.evaluate((el) => el.scrollWidth - el.clientWidth);
  const tops = () => row.locator('.chore-group').evaluateAll((all) => new Set(all.map((el) => el.getBoundingClientRect().top)).size);
  await add(['Riley', 'Casey']);
  await go('Tasks');
  await expect(row.locator('.chore-group')).toHaveCount(5);
  expect(await hidden()).toBe(0);
  await add(['Jordan']);
  await go('Tasks');
  await expect(row.locator('.chore-group')).toHaveCount(6);
  if (app.isWall) expect(await hidden()).toBeGreaterThan(0);
  else expect(await hidden()).toBe(0);
  expect(await tops()).toBe(app.isWall ? 1 : 6);
  // The circle of the routine is exactly above the checks of its steps.
  const middle = (name: string) => row.locator(name).first().evaluate((el) => { const box = el.getBoundingClientRect(); return box.left + box.width / 2; });
  expect(await middle('.whole span')).toBeCloseTo(await middle('.routine li .box'), 0);
});

test('today can be skipped for one person, and brought back with its checks', async ({ app, page }) => {
  await start(app);
  const list = page.getByRole('region', { name: 'Tasks' });
  const sam = list.getByRole('group', { name: 'Sam' });
  const boxes = await sam.getByRole('checkbox').count();
  await alex(app).getByRole('checkbox', { name: /cat/ }).click();
  await expect(row(app, /^Stars/)).toContainText('4 stars');
  await page.getByRole('button', { name: 'All tasks' }).click();
  const skip = app.sheet().getByRole('group', { name: 'Skip today' });
  await skip.getByRole('button', { name: 'Alex' }).click();
  await expect(skip.getByRole('button', { name: 'Alex' })).toHaveAttribute('aria-pressed', 'true');
  await press(app, 'Close');
  await expect(alex(app)).toContainText('Skipped today');
  await expect(alex(app).getByRole('checkbox')).toHaveCount(0);
  await expect(alex(app).locator('.routine')).toHaveCount(0);
  await expect(row(app, /^Stars/)).toContainText('4 stars');
  await expect(sam.getByRole('checkbox')).toHaveCount(boxes);

  await row(app, /^Bring back/).click();
  await expect(alex(app).getByRole('checkbox', { name: /cat/ })).toBeChecked();
  await expect(alex(app)).toContainText('2 of 5');

  // The same button in "All tasks" brings them back too, and a skipped day ends by itself.
  await page.getByRole('button', { name: 'All tasks' }).click();
  for (const pressed of ['true', 'false', 'true']) {
    await skip.getByRole('button', { name: 'Alex' }).click();
    await expect(skip.getByRole('button', { name: 'Alex' })).toHaveAttribute('aria-pressed', pressed);
  }
  await press(app, 'Close');
  await page.clock.setSystemTime(new Date('2027-01-14T07:00:00-08:00'));
  await page.clock.runFor(6000);
  await expect(alex(app)).not.toContainText('Skipped today');
  await expect(alex(app)).toContainText('0 of 5');
  await expect(alex(app).getByRole('checkbox', { name: /Set the table/ })).toBeVisible();
  await expect(alex(app)).not.toContainText(/Set the table\s*Overdue/);
});
