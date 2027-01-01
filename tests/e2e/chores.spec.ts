import { expect, test, type App } from './app';

const group = (app: App, name: string) => app.page.getByRole('region', { name: 'Tasks' }).getByRole('group', { name });
const box = (app: App, person: string, chore: string) => group(app, person).getByRole('checkbox', { name: new RegExp(chore) });
const undo = (app: App) => app.page.getByRole('button', { name: 'Undo', exact: true });
const start = async (app: App) => {
  await app.open();
  await app.openList('Tasks');
};
const add = async (app: App, text: string, fill: () => Promise<void>) => {
  await app.page.getByRole('button', { name: 'Add task' }).click();
  await app.sheet().getByLabel('Chore', { exact: true }).fill(text);
  await fill();
  await app.sheet().getByRole('button', { name: 'Save' }).click();
  await expect(app.sheet()).toBeHidden();
};
const press = (app: App, name: string) => app.sheet().getByRole('button', { name, exact: true }).click();

test('two people on one chore each have their own check, and a second tap opens it again', async ({ app }) => {
  await start(app);
  await box(app, 'Alex', 'Set the table').click();
  await expect(box(app, 'Alex', 'Set the table')).toBeChecked();
  await expect(box(app, 'Sam', 'Set the table')).not.toBeChecked();
  await expect(undo(app)).toHaveCount(0);
  await box(app, 'Alex', 'Set the table').click();
  await expect(box(app, 'Alex', 'Set the table')).not.toBeChecked();
});

test('a late chore is marked until it is done', async ({ app, page }) => {
  await start(app);
  const books = box(app, 'Alex', 'Return the library books');
  await expect(books).toContainText('Overdue');
  await books.click();
  await expect(books).toBeChecked();
  await expect(books).not.toContainText('Overdue');
  await page.clock.setSystemTime(new Date('2027-01-14T08:00:00-08:00'));
  await page.clock.runFor(6000);
  await expect(books).toHaveCount(0);
  await page.getByRole('button', { name: 'All tasks' }).click();
  await press(app, 'Clear finished (1)');
  await expect(app.sheet()).not.toContainText('library');
});

test('a chore for anyone asks who did it', async ({ app }) => {
  await start(app);
  await box(app, 'Anyone', 'Water the plants').click();
  await press(app, 'Alex');
  await expect(app.sheet()).toBeHidden();
  await expect(box(app, 'Anyone', 'Water the plants')).toBeChecked();
  await expect(box(app, 'Anyone', 'Water the plants')).toContainText('Alex');
});

test('a chore on days shows only on those days', async ({ app, page }) => {
  await start(app);
  await add(app, 'Take out the bins', async () => {
    await press(app, 'Sam');
    await press(app, 'On days');
    await expect(app.sheet().getByRole('button', { name: 'Save' })).toBeDisabled();
    await press(app, 'Thursday');
  });
  await expect(box(app, 'Sam', 'bins')).toHaveCount(0);
  await page.getByRole('button', { name: 'All tasks' }).click();
  await expect(app.sheet().getByRole('button', { name: /bins/ })).toContainText('Sam · Thu');
  await app.sheet().getByRole('button', { name: 'Close' }).click();
  await page.clock.setSystemTime(new Date('2027-01-14T08:00:00-08:00'));
  await page.clock.runFor(6000);
  await expect(box(app, 'Sam', 'bins')).toBeVisible();
  await page.clock.setSystemTime(new Date('2027-01-15T08:00:00-08:00'));
  await page.clock.runFor(6000);
  await expect(box(app, 'Sam', 'bins')).toContainText('Overdue');
});

test('a chore can be skipped or removed, with Undo', async ({ app }) => {
  await start(app);
  const cat = box(app, 'Alex', 'Feed the cat');
  const edit = group(app, 'Alex').getByRole('button', { name: 'Edit Feed the cat' });
  for (const action of ['Skip this time', 'Remove chore']) {
    await edit.click();
    await press(app, action);
    await expect(cat).toHaveCount(0);
    await undo(app).click();
    await expect(cat).not.toBeChecked();
  }
  await edit.click();
  await expect(app.sheet().getByRole('button', { name: 'Every day' })).toHaveAttribute('aria-pressed', 'true');
  await expect(app.sheet().getByRole('button', { name: 'Alex' })).toHaveAttribute('aria-pressed', 'true');
});

test('evening chores wait under Later today, and a finished group folds after a moment', async ({ app, page }) => {
  await start(app);
  await expect(group(app, 'Sam').getByRole('heading', { name: 'Later today' })).toBeVisible();
  await box(app, 'Sam', 'gate').click();
  await box(app, 'Sam', 'table').click();
  await expect(group(app, 'Sam')).toContainText('2 of 2');
  await page.clock.runFor(6000);
  await expect(group(app, 'Sam').getByRole('checkbox')).toHaveCount(0);
  const name = group(app, 'Sam').getByRole('button', { name: 'Sam: all done' });
  await name.click();
  await expect(group(app, 'Sam').getByRole('checkbox')).toHaveCount(2);
  // It closes with a tap, or by itself when nobody does.
  await name.click();
  await expect(group(app, 'Sam').getByRole('checkbox')).toHaveCount(0);
  await name.click();
  await expect(group(app, 'Sam').getByRole('checkbox')).toHaveCount(2);
  await page.clock.runFor(31_000);
  await expect(group(app, 'Sam').getByRole('checkbox')).toHaveCount(0);
});

test('an old chore keeps its text and repeat when it is given to a person', async ({ app }) => {
  await start(app);
  await group(app, 'Anyone').getByRole('button', { name: 'Edit Water the plants' }).click();
  await expect(app.sheet().getByRole('button', { name: 'Any time this week' })).toHaveAttribute('aria-pressed', 'true');
  await press(app, 'Alex');
  await press(app, 'Save');
  await expect(box(app, 'Alex', 'Water the plants')).toBeVisible();
  await expect(group(app, 'Anyone')).toHaveCount(0);
});

test('chores work with no connection', async ({ app, context }) => {
  await start(app);
  await context.setOffline(true);
  await box(app, 'Alex', 'Feed the cat').click();
  await expect(box(app, 'Alex', 'Feed the cat')).toBeChecked();
  await context.setOffline(false);
});

test('Undo is in sight without a scroll', async ({ app }) => {
  await start(app);
  await group(app, 'Alex').getByRole('button', { name: 'Edit Feed the cat' }).click();
  await press(app, 'Skip this time');
  await expect(undo(app)).toBeVisible();
  // The middle and the lower edge of the button must not be under the bottom bar or off the screen.
  expect(await undo(app).evaluate((el) => {
    const { left, width, top, height } = el.getBoundingClientRect();
    return [0.5, 0.95].every((part) => document.elementFromPoint(left + width / 2, top + height * part) === el);
  })).toBe(true);
});

// The demo has routines. They show only with &routines.
test('routines are hidden: in Tasks, in "All tasks", in the form and in the count of today', async ({ app, page }) => {
  await app.open();
  await expect(page.getByRole('button', { name: '6 tasks left today' })).toBeVisible();
  await app.openList('Tasks');
  const tasks = page.getByRole('region', { name: 'Tasks' });
  await expect(tasks.getByText('Set the table').first()).toBeVisible();
  await expect(tasks.locator('.routine')).toHaveCount(0);
  await expect(tasks.getByText('Make the bed')).toHaveCount(0);
  await tasks.getByRole('button', { name: 'All tasks' }).click();
  await expect(app.sheet().getByText('Set the table')).toBeVisible();
  await expect(app.sheet().getByText(/routine/i)).toHaveCount(0);
  await app.sheet().getByRole('button', { name: 'Close' }).click();
  await tasks.getByRole('button', { name: '+ Add task' }).click();
  await expect(app.sheet().getByRole('button', { name: 'Routine', exact: true })).toHaveCount(0);
});
