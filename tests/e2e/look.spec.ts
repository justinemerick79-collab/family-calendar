import { expect, test, type App } from './app';

const html = (app: App) => app.page.locator('html');
const at = async (app: App, time: string) => {
  await app.page.clock.setSystemTime(new Date(`${time}-08:00`));
  await app.page.clock.runFor(10_000);
};
const button = (app: App) => app.page.getByRole('button', { name: /Use (dark|light) look/ });
const choose = async (app: App, name: 'Auto' | 'Light' | 'Dark') => {
  await app.page.getByRole('button', { name: 'Settings' }).click();
  await app.sheet().getByRole('group', { name: 'Look' }).getByRole('button', { name }).click();
};

test('the wall is light from 7 AM and dark from 7 PM', async ({ app }) => {
  await app.open();
  if (!app.isWall) return expect(html(app)).toHaveAttribute('data-theme', 'light');
  await at(app, '2027-01-13T18:59:30');
  await expect(html(app)).toHaveAttribute('data-theme', 'light');
  await at(app, '2027-01-13T19:00:00');
  await expect(html(app)).toHaveAttribute('data-theme', 'dark');
  await at(app, '2027-01-14T06:59:30');
  await expect(html(app)).toHaveAttribute('data-theme', 'dark');
  await at(app, '2027-01-14T07:00:00');
  await expect(html(app)).toHaveAttribute('data-theme', 'light');
});

test('one tap lasts until the next automatic change', async ({ app }) => {
  await app.open();
  // Phones have the choice only in Settings.
  if (!app.isWall) return expect(button(app)).toBeHidden();
  await at(app, '2027-01-13T21:00:00');
  await button(app).click();
  await expect(html(app)).toHaveAttribute('data-theme', 'light');
  await at(app, '2027-01-14T07:00:00');
  await expect(html(app)).toHaveAttribute('data-theme', 'light');
  await at(app, '2027-01-14T19:00:00');
  await expect(html(app)).toHaveAttribute('data-theme', 'dark');
  await at(app, '2027-01-14T21:00:00');
  await expect(html(app)).toHaveAttribute('data-theme', 'dark');
});

test('a fixed choice stays, also after a reload, and the first paint is right', async ({ app, page }) => {
  await app.open();
  await choose(app, 'Dark');
  await expect(html(app)).toHaveAttribute('data-theme', 'dark');
  await app.sheet().getByRole('button', { name: 'Close' }).click();
  await at(app, '2027-01-14T07:00:00');
  await expect(html(app)).toHaveAttribute('data-theme', 'dark');
  // With the app's own code blocked, only the lines in index.html can set the look.
  await page.route('**/src/main.tsx*', (route) => route.fulfill({ contentType: 'text/javascript', body: '' }));
  await page.reload();
  await expect(html(app)).toHaveAttribute('data-theme', 'dark');
  await expect(html(app)).toHaveCSS('background-color', 'rgb(29, 32, 36)');
});

test('the first paint is dark on a wall in Auto at night', async ({ app, page }) => {
  await app.open();
  await page.clock.setSystemTime(new Date('2027-01-13T22:00:00-08:00'));
  await page.route('**/src/main.tsx*', (route) => route.fulfill({ contentType: 'text/javascript', body: '' }));
  await page.reload();
  await expect(html(app)).toHaveAttribute('data-theme', app.isWall ? 'dark' : 'light');
});

test('a phone in Auto follows its own setting', async ({ app, page }) => {
  await app.open();
  await page.emulateMedia({ colorScheme: 'dark' });
  await expect(html(app)).toHaveAttribute('data-theme', app.isWall ? 'light' : 'dark');
});

test('a change of look keeps the open form', async ({ app, page }) => {
  await app.open();
  await page.getByRole('button', { name: '+ Add' }).click();
  await app.sheet().getByLabel('Title').fill('Recital');
  if (app.isWall) await at(app, '2027-01-13T19:00:00');
  else await page.emulateMedia({ colorScheme: 'dark' });
  await expect(html(app)).toHaveAttribute('data-theme', 'dark');
  await expect(app.sheet().getByLabel('Title')).toHaveValue('Recital');
});

test('dots stand out from the page in both looks', async ({ app, page }) => {
  await app.open();
  for (const look of ['light', 'dark']) {
    const lowest = await page.evaluate((value) => {
      document.documentElement.dataset.theme = value;
      const style = getComputedStyle(document.documentElement);
      const light = (name: string) => {
        const hex = style.getPropertyValue(name).trim();
        const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
        return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
      };
      const ratio = (a: number, b: number) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
      const ids = [...Array(11).keys()].map((i) => String(i + 1)).concat('none');
      return Math.min(...ids.flatMap((id) => ['--cell', '--raised', '--panel'].map((back) => ratio(light(`--cat-${id}-dot`), light(back)))));
    }, look);
    expect(lowest, look).toBeGreaterThanOrEqual(3);
  }
});

test('"+3 more" is never cut off', async ({ app, page }) => {
  await app.open();
  if (!app.isWall) return;
  const cut = await page.locator('.cell').evaluateAll((cells) => cells.filter((cell) => cell.scrollHeight > cell.clientHeight).length);
  await expect(page.getByText('+3 more')).toBeVisible();
  expect(cut).toBe(0);
});

test('event names in the month are full, and a time is never cut in half', async ({ app, page }) => {
  if (!app.isWall) return;
  await app.open();
  const cutNames = page.locator('.month .line .what').evaluateAll((all) => all.filter((el) => el.scrollHeight > el.clientHeight + 2).map((el) => el.textContent));
  expect(await cutNames).toEqual(['Quarterly report due to the whole team']);
  for (const size of [{ width: 3440, height: 1440 }, { width: 1280, height: 720 }]) {
    await page.setViewportSize(size);
    const half = await page.locator('.month .line .when').evaluateAll((all) => all.filter((el) => {
      const [time, line] = [el.getBoundingClientRect(), el.parentElement!.getBoundingClientRect()];
      const inside = time.top < line.bottom - 1;
      return inside && (time.bottom > line.bottom + 2 || time.right > line.right + 1);
    }).length);
    expect(half, `${size.width}`).toBe(0);
  }
});
