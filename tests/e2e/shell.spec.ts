import { expect, test } from './app';

const nav = 'Sections';

test('the navigation opens a large list next to today, and the calendar again', async ({ app, page }) => {
  await app.open();
  const rail = page.getByRole('navigation', { name: nav });
  await rail.getByRole('button', { name: 'Tasks' }).click();
  await expect(page.getByRole('checkbox', { name: /Feed the cat/ })).toHaveCount(1);
  await expect(page.locator('.month')).toBeHidden();
  if (app.isWall) await expect(page.locator('.sidebar').getByText('Dentist')).toBeVisible();
  await rail.getByRole('button', { name: 'Calendar' }).click();
  await expect(page.locator('.month')).toBeVisible();
});

test('the wall goes back to the calendar by itself, but never while someone writes', async ({ app, page }) => {
  await app.open();
  if (!app.isWall) return;
  await page.getByRole('navigation', { name: nav }).getByRole('button', { name: 'Notes' }).click();
  await page.getByRole('button', { name: /Add note/ }).click();
  await app.sheet().getByRole('textbox').fill('Half a note');
  await page.clock.runFor(7 * 60_000);
  await expect(app.sheet().getByRole('textbox')).toHaveValue('Half a note');
  await app.sheet().getByRole('button', { name: 'Close' }).click();
  await page.clock.runFor(4 * 60_000);
  await expect(page.locator('.month')).toBeVisible();
});

test('an event of several days is one bar, with its name once in each week', async ({ app, page }) => {
  await app.open();
  if (!app.isWall) return;
  const bar = page.locator('.month .chip').filter({ hasText: 'Grandma visits' });
  await expect(bar).toHaveCount(4);
  await expect(bar.locator('.line')).toHaveCount(2);
});

test('what is over looks different from what is next', async ({ app, page }) => {
  await app.open();
  await page.clock.setSystemTime(new Date('2027-01-13T11:00:00-08:00'));
  await page.clock.runFor(6000);
  await page.getByRole('button', { name: 'Week', exact: true }).click();
  await expect(page.locator('.week .chip.past')).toHaveText([/Dentist/]);
  await expect(page.locator('.week .chip').filter({ hasText: 'Lunch with Sam' })).not.toHaveClass(/past/);
});

test('no part of a phone form is under the bottom bar', async ({ app, page }) => {
  await app.open();
  await page.getByRole('button', { name: '+ Add' }).click();
  const top = await page.evaluate(() => document.elementFromPoint(innerWidth / 2, innerHeight - 20)?.closest('.rail'));
  expect(top).toBeNull();
});

test('a full day in the week says how many more there are, and no card is cut', async ({ app, page }) => {
  const more = page.locator('.week-more');
  if (app.isWall) await page.setViewportSize({ width: 1280, height: 720 });
  await app.open();
  await page.getByRole('button', { name: 'Week', exact: true }).click();
  // On a phone the day is as long as its events.
  if (!app.isWall) return expect(more).toHaveCount(0);
  const chips = page.locator('.week .chip');
  await expect(chips.filter({ hasText: 'Dentist' })).toBeVisible();
  expect(await chips.evaluateAll((all) => all.filter((el) => el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1).length)).toBe(0);
  const today = page.locator('.week-day.today');
  const [shown, all] = [await today.locator('.chip:not(.no-room)').count(), await today.locator('.chip').count()];
  expect(shown).toBeLessThan(all);
  await expect(today.locator('.week-more')).toHaveText(`+${all - shown} more`);
  const outside = await today.locator('.cards').evaluate((box) => [...box.querySelectorAll('.chip:not(.no-room), .week-more')].filter((el) => el.getBoundingClientRect().bottom > box.getBoundingClientRect().bottom + 1).length);
  expect(outside).toBe(0);
  await today.locator('.week-more').click();
  await expect(app.sheet()).toHaveAccessibleName('Wednesday, January 13');
});

test('in a full day, what is over goes behind what is next', async ({ app, page }) => {
  if (!app.isWall) return;
  await app.open();
  await page.clock.setSystemTime(new Date('2027-01-13T14:20:00-08:00'));
  await page.clock.runFor(6000);
  const first = (place: string) => page.locator(`${place} .chip`).first();
  await expect(first('.month .cell.today')).toContainText('Quarterly report');
  await page.getByRole('button', { name: 'Week', exact: true }).click();
  await expect(first('.week-day.today')).toContainText('Quarterly report');
});

test('the mark for now never stands on the words of an hour', async ({ app, page }) => {
  await app.open();
  await page.getByRole('button', { name: 'Day', exact: true }).click();
  for (const time of ['09:57', '10:00', '10:20', '10:33', '10:36', '10:45']) {
    await page.clock.setSystemTime(new Date(`2027-01-13T${time}:00-08:00`));
    await page.clock.runFor(10_000);
    await expect(page.locator('.now-line b')).toHaveText(time.replace(/^0|:00$/g, ''));
    const under = await page.locator('.day-hours').evaluate((hours) => {
      const mark = hours.querySelector('.now-line b')!.getBoundingClientRect();
      return [...hours.querySelectorAll('.hour')].filter((hour) => {
        const words = document.createRange();
        words.selectNodeContents(hour);
        const { top, bottom } = words.getBoundingClientRect();
        return top < mark.bottom && bottom > mark.top;
      }).map((hour) => hour.textContent);
    });
    expect(under, time).toEqual([]);
  }
});

test('with a larger family, the names on a phone stay in one row, and each can be tapped', async ({ app, page }) => {
  if (app.isWall) return;
  await app.open();
  await page.getByRole('button', { name: 'Settings' }).click();
  for (const name of ['Riley', 'Casey', 'Jordan']) {
    await page.getByRole('button', { name: 'Add person' }).click();
    const person = page.getByRole('dialog', { name: 'Add person' });
    await person.getByLabel('Name').fill(name);
    await person.getByRole('button', { name: 'Save' }).click();
  }
  await page.getByRole('dialog', { name: 'Settings' }).getByRole('button', { name: 'Close' }).click();
  const names = page.locator('.toolbar .picker-people');
  expect((await names.boundingBox())!.height).toBeLessThan(60);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
  await names.getByRole('button', { name: 'Jordan' }).click();
  await expect(page.getByRole('heading', { name: 'Today for Jordan' })).toBeAttached();
});

test('the buttons of the title bar look low, but have the full size for a finger, with no overlap', async ({ app, page }) => {
  await app.open();
  const least = app.isWall ? 76 : 44;
  const wrong = await page.locator('.toolbar').evaluate((bar, size) => [...bar.querySelectorAll('button')].filter((b) => b.offsetWidth).flatMap((button) => {
    const { left, right, top, bottom } = button.getBoundingClientRect();
    const [x, y] = [(left + right) / 2, (top + bottom) / 2];
    const at = (up: number) => document.elementFromPoint(x, y + up)?.closest('button') === button;
    return at(0) && at(size / 2 - 1) && at(1 - size / 2) ? [] : [button.textContent || button.ariaLabel];
  }), least);
  expect(wrong).toEqual([]);
});
