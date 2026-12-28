import { expect, test, type App } from './app';

// The demo day is Wednesday, January 13, 2027.
const NOW = new Date('2027-01-13T08:00:00-08:00');
async function openAt(app: App, options = '') {
  await app.page.clock.setSystemTime(NOW);
  await app.page.goto(`/?demo${app.isWall ? '&wall' : ''}${options}`);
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

  await form.getByLabel('Calendar link').fill('https://example.com/page');
  await press(app, 'Read');
  await expect(form.getByRole('alert')).toContainText('not a calendar link');
  await form.getByLabel('Calendar link').fill('https://example.com/dates.ics');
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
  await page.goto(`/?demo${app.isWall ? '&wall' : ''}&school&noschool`);
  await expect(off).toBeVisible();
  await expect(page.getByRole('alert')).toHaveCount(0);
});
