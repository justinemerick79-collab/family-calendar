import { expect, test, type App } from './app';

// The demo day is Wednesday, January 13, 2027.
const NOW = new Date('2027-01-13T08:00:00-08:00');
async function openAt(app: App, options = '') {
  await app.page.clock.setSystemTime(NOW);
  await app.page.goto(`/?demo${app.isWall ? '&wall' : ''}&routines${options}`);
  await expect(app.page.locator('.view')).toHaveAttribute('aria-busy', 'false');
}
const press = (app: App, name: string | RegExp) => app.sheet().last().getByRole('button', { name, exact: true }).click();
const choose = (app: App, group: string, name: string) => app.sheet().last().getByRole('group', { name: group, exact: true }).getByRole('button', { name, exact: true }).click();

test('no school and early days have a name in each view, and the reason in the day', async ({ app, page }) => {
  await openAt(app, '&school');
  // The day off is also a holiday.
  await expect(page.getByRole('button', { name: /^Monday, January 18, \d+ events?, Martin Luther King Jr. Day · No school$/ })).toBeVisible();
  await expect(page.locator('.cell.today .school')).toHaveCount(0);
  if (app.isWall) await expect(page.locator('.now-part .school')).toHaveText('Alex: out at 2:25 PM');
  await expect(page.locator('.chip').filter({ hasText: /school/i })).toHaveCount(0);
  await app.day('January 27').first().click();
  await expect(app.sheet().locator('.holiday')).toHaveText('Alex: no school (Winter Break)');
  await press(app, 'Close');
  // "No school" is never cut: the name of the holiday gets short.
  if (app.isWall) {
    for (const width of [3440, 1280]) {
      await page.setViewportSize({ width, height: 1000 });
      const cut = await page.locator('.cell-top .school').evaluateAll((all) => all.filter((el) => el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1).map((el) => el.textContent));
      expect(cut, `${width}`).toEqual([]);
    }
    await page.setViewportSize({ width: 3440, height: 1440 });
  }
  await page.getByRole('button', { name: 'Week', exact: true }).click();
  await expect(page.locator('.week-day.today .school')).toHaveText('Alex: out at 2:25 PM');
  await page.getByRole('button', { name: 'Day', exact: true }).click();
  await expect(page.locator('.day-head .school')).toHaveText('Alex: out at 2:25 PM');
});

test('a parent adds a school with a link, answers what is not clear, and adds days', async ({ app, page }) => {
  await openAt(app);
  await expect(page.locator('.school')).toHaveCount(0);
  await page.getByRole('button', { name: 'Settings' }).first().click();
  await app.sheet().getByRole('button', { name: '+ Add school' }).click();
  const form = app.sheet().last();
  await press(app, 'Save');
  await expect(form.getByRole('alert')).toContainText('name');
  await form.getByLabel('Name', { exact: true }).fill('Hill School');
  await expect(form.getByRole('group', { name: 'Who goes there' }).getByRole('button')).toHaveText([/Alex/]);
  await choose(app, 'Who goes there', 'Alex');

  await form.getByLabel('Calendar link', { exact: true }).fill('https://example.com/page');
  await press(app, 'Read');
  await expect(form.getByRole('alert')).toContainText('not a calendar link');
  await form.getByLabel('Calendar link', { exact: true }).fill('https://example.com/dates.ics');
  await press(app, 'Save');
  await expect(form.getByRole('alert')).toContainText('Tap "Read"');
  await press(app, 'Read');
  await expect(form).toContainText('Found 4 dates.');
  await expect(form.getByRole('group', { name: /No School|Dismissal/ })).toHaveCount(0);

  await press(app, 'Paste several');
  await form.getByLabel(/^Dates/).fill('2/1-2/2/2027 Staff days\nsoon Party');
  await press(app, 'Add these days');
  await expect(form).toContainText('1 added.');
  await expect(form.getByLabel(/^Dates/)).toHaveValue('soon Party');
  await expect(form).toContainText('Feb 1, 2027 – Feb 2, 2027 · No school');
  await press(app, 'Save');

  const line = app.sheet().getByRole('button', { name: /Hill School/ });
  await expect(line).toContainText('1 date needs an answer');
  await line.click();
  await choose(app, 'Conferences', 'No school');
  await press(app, 'Save');
  await expect(line).not.toContainText('answer');
  await press(app, 'Close');
  for (const day of ['January 12', 'February 1']) {
    await expect(page.getByRole('button', { name: new RegExp(`${day}, \\d+ events?, .*No school`) }).first()).toBeAttached();
  }
});

test('with no answer from the school, the last copy stays', async ({ app, page }) => {
  await openAt(app, '&school');
  const off = page.getByRole('button', { name: /^Wednesday, January 27, \d+ events?, No school$/ });
  await expect(off).toBeVisible();
  await page.clock.setSystemTime(new Date('2027-01-15T08:00:00-08:00'));
  await page.goto(`/?demo${app.isWall ? '&wall' : ''}&routines&school&noschool`);
  await expect(off).toBeVisible();
  await expect(page.getByRole('alert')).toHaveCount(0);
});

// With &school, Alex and Sam have a morning routine for school days, and Alex an evening one. Two steps of Alex are done.
const tasksOf = (app: App, name: string) => app.page.getByRole('region', { name: 'Tasks' }).getByRole('group', { name, exact: true });
const evening = (app: App) => tasksOf(app, 'Alex').getByRole('button', { name: /^Evening/ });
const settings = (app: App) => app.page.getByRole('button', { name: 'Settings' }).first().click();
async function openSchool(app: App) {
  if (!app.isWall) await app.page.getByRole('navigation', { name: 'Sections' }).getByRole('button', { name: 'Calendar' }).click();
  await settings(app);
  await app.sheet().getByRole('button', { name: /Hill School/ }).click();
}
async function saveSchool(app: App) {
  await press(app, 'Save');
  await press(app, 'Close');
  await app.openList('Tasks');
}
async function openDay(app: App, day: string, options = '') {
  await app.page.clock.setSystemTime(new Date(`${day}T08:00:00-08:00`));
  await app.page.goto(`/?demo${app.isWall ? '&wall' : ''}&routines&school${options}`);
  await app.openList('Tasks');
}

test('on a day off only the child who goes there has no routine, and one that was started stays', async ({ app, page }) => {
  await openDay(app, '2027-01-18');
  await expect(tasksOf(app, 'Sam').locator('.routine')).toContainText('0 of 5');
  await expect(evening(app)).toHaveCount(0);
  await expect(tasksOf(app, 'Alex').locator('.routine')).toContainText('2 of 5');
  for (const name of ['Make the bed', 'Get dressed']) await tasksOf(app, 'Alex').getByRole('checkbox', { name }).click();
  await expect(tasksOf(app, 'Alex').locator('.routine')).toHaveCount(0);

  // A child with nothing to do sees why.
  if (!app.isWall) await page.getByRole('navigation', { name: 'Sections' }).getByRole('button', { name: 'Calendar' }).click();
  await settings(app);
  await press(app, /Add person/);
  await app.sheet().last().getByLabel('Name').fill('Riley');
  await press(app, 'Child');
  await press(app, 'Save');
  await app.sheet().getByRole('button', { name: /Hill School/ }).click();
  await choose(app, 'Who goes there', 'Riley');
  await saveSchool(app);
  await expect(tasksOf(app, 'Riley')).toContainText('No school today');
});

test('a day by hand and the summer break stop the tasks for school days', async ({ app }) => {
  await openDay(app, '2027-01-13');
  await expect(evening(app)).toBeVisible();
  await openSchool(app);
  await press(app, 'Add this day');
  await saveSchool(app);
  await expect(evening(app)).toHaveCount(0);
  await openSchool(app);
  await press(app, /^Remove /);
  await saveSchool(app);
  await expect(evening(app)).toBeVisible();

  await openSchool(app);
  const form = app.sheet().last();
  await press(app, 'Set dates');
  const setDay = async (label: string, day: number) => {
    if (!app.isWall) return form.getByLabel(label, { exact: true }).fill(`2027-01-${day}`);
    await form.getByRole('button', { name: new RegExp(`^${label}: `) }).click();
    const picker = form.getByRole('group', { name: label, exact: true });
    while (!(await picker.getByText('January 2027').isVisible())) await picker.getByRole('button', { name: 'Previous month' }).click();
    await picker.getByRole('button', { name: `January ${day}`, exact: true }).click();
  };
  await setDay('First day off', 13);
  await setDay('Last day off', 12);
  await press(app, 'Save');
  await expect(form.getByRole('alert')).toContainText('summer break');
  await setDay('Last day off', 15);
  await saveSchool(app);
  await expect(evening(app)).toHaveCount(0);
  await openSchool(app);
  await expect(form.getByRole('button', { name: 'Set dates' })).toHaveAttribute('aria-pressed', 'true');
  await press(app, 'No dates');
  await saveSchool(app);
  await expect(evening(app)).toBeVisible();
});

test('the forms say what "School days" means for each person', async ({ app, page }) => {
  await openDay(app, '2027-01-13');
  await page.getByRole('button', { name: 'All tasks' }).click();
  await app.sheet().getByRole('button', { name: /Morning routine/ }).click();
  await expect(app.sheet().last()).toContainText('Follows the school calendar of Alex.');
  await expect(app.sheet().last()).toContainText('Monday to Friday for Sam, with no school in Settings.');
  await press(app, 'Every day');
  await expect(app.sheet().last()).not.toContainText('Follows');
  await press(app, 'Close');
  await press(app, 'Close');

  await page.getByRole('button', { name: 'Add task' }).click();
  await app.sheet().getByLabel('Chore', { exact: true }).fill('Pack lunch');
  await press(app, 'On days');
  await press(app, 'School days');
  await expect(app.sheet()).toContainText('Monday to Friday.');
  await expect(app.sheet().getByRole('button', { name: 'Friday' })).toHaveAttribute('aria-pressed', 'true');
  await choose(app, 'Who', 'Alex');
  await expect(app.sheet()).toContainText('Follows the school calendar of Alex.');
  await press(app, 'Save');
  await page.getByRole('button', { name: 'All tasks' }).click();
  await expect(app.sheet().getByRole('button', { name: /Pack lunch/ })).toContainText('Alex · School days');
});

test('with no answer from the school, the saved dates decide about the tasks', async ({ app, page }) => {
  await openAt(app, '&school');
  await expect.poll(() => page.evaluate(() => localStorage.getItem('family-calendar-schools'))).toContain('Winter Break');
  await openDay(app, '2027-01-27', '&noschool');
  await expect(tasksOf(app, 'Sam').locator('.routine')).toBeVisible();
  await expect(evening(app)).toHaveCount(0);
});
