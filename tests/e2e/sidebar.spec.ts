import { expect, test } from './app';

test('the sidebar closes, and the time and weather move next to the title', async ({ app, page }) => {
  await app.open();
  const hide = page.getByRole('button', { name: 'Hide sidebar' });
  if (!app.isWall) return expect(hide).toHaveCount(0);
  const before = (await page.locator('.month').boundingBox())!.width;
  await hide.click();
  await expect(page.locator('.sidebar')).toHaveCount(0);
  const title = page.locator('.toolbar');
  await expect(title.locator('.clock')).toHaveText('8:00 AM');
  await expect(title.locator('.weather')).toContainText('°');
  expect((await page.locator('.month').boundingBox())!.width).toBeGreaterThan(before + 800);

  await title.locator('.weather').click();
  const [card, clock] = [(await app.sheet().boundingBox())!, (await title.locator('.clock').boundingBox())!];
  expect(card.x).toBeGreaterThan(clock.x + clock.width);
  await app.sheet().getByRole('button', { name: 'Close' }).click();

  await page.reload();
  await expect(title.locator('.clock')).toBeVisible();
  for (const place of ['Dinner', 'Tasks']) {
    await page.getByRole('navigation', { name: 'Sections' }).getByRole('button', { name: place }).click();
    await expect(title.locator('.clock')).toBeVisible();
  }
  await page.getByRole('button', { name: 'Show sidebar' }).click();
  await expect(page.locator('.sidebar .clock')).toBeVisible();
  await expect(title.locator('.clock')).toHaveCount(0);
});

test('timers stay in sight and still ring while the sidebar is closed', async ({ app, page }) => {
  await app.open();
  if (!app.isWall) return;
  for (const minutes of [5, 10]) {
    await page.getByRole('button', { name: 'Timer', exact: true }).click();
    await page.getByRole('button', { name: `Start ${minutes} minutes` }).click();
  }
  await page.getByRole('button', { name: 'Hide sidebar' }).click();
  const timers = page.locator('.toolbar').getByRole('button', { name: /^Timer, / });
  await expect(timers).toHaveCount(2);
  for (const one of await timers.all()) await expect(one).toBeInViewport({ ratio: 1 });
  await timers.first().click();
  await expect(app.sheet().getByRole('button', { name: 'Pause' })).toBeVisible();
  await app.sheet().getByRole('button', { name: 'Make small' }).click();
  await page.clock.runFor(5 * 60_000 + 1000);
  await expect(page.getByRole('dialog', { name: 'Time is up' })).toBeVisible();
});

test('on a laptop the title bar has no part outside the screen, with the sidebar open or closed', async ({ app, page }) => {
  if (!app.isWall) return;
  await page.setViewportSize({ width: 1280, height: 720 });
  await app.open();
  const extra = () => page.locator('.toolbar').evaluate((el) => el.scrollWidth - el.clientWidth);
  expect(await extra()).toBeLessThanOrEqual(0);
  await page.getByRole('button', { name: 'Hide sidebar' }).click();
  expect(await extra()).toBeLessThanOrEqual(0);
});

test('the menu has the order of the owner, and the sidebar is only for today', async ({ app, page }) => {
  await app.open();
  const places = page.getByRole('navigation', { name: 'Sections' }).getByRole('button');
  expect((await places.allTextContents()).slice(0, 5)).toEqual(['Calendar', 'Tasks', 'Dinner', 'Groceries', 'Notes']);
  if (app.isWall) await expect(page.locator('.lists-part')).toHaveCount(0);
  await app.openList('Groceries');
  await expect(page.getByRole('region', { name: 'Groceries' })).toHaveCount(1);
  if (app.isWall) await expect(page.locator('.sidebar .chip')).toHaveCount(6);
});

test('the line under today says how many tasks are left, and opens them', async ({ app, page }) => {
  await app.open();
  const line = page.locator('.tasks-line');
  const left = async () => parseInt((await line.textContent())!, 10);
  await expect(line).toHaveText(/^\d+ tasks left today$/);
  const before = await left();
  await line.click();
  const cat = page.getByRole('checkbox', { name: /Feed the cat/ });
  await cat.click();
  await expect(cat).toBeInViewport();
  if (!app.isWall) await page.getByRole('navigation', { name: 'Sections' }).getByRole('button', { name: 'Calendar' }).click();
  await expect.poll(left).toBe(before - 1);
  await page.getByRole('group', { name: 'Show' }).getByRole('button', { name: 'Sam' }).click();
  expect(await left()).toBeLessThan(before - 1);
});
