import { expect, test, type App } from './app';

async function openAt(app: App, day: string, options = '') {
  await app.page.clock.setSystemTime(new Date(`${day}T10:00:00-07:00`));
  await app.page.goto(`/?demo${app.isWall ? '&wall' : ''}${options}`);
  await expect(app.page.locator('.view')).toHaveAttribute('aria-busy', 'false');
}
const html = (app: App) => app.page.locator('html');
const art = (app: App) => app.page.locator('.season-title svg').first();
async function choose(app: App, group: string, name: string) {
  await app.page.getByRole('button', { name: 'Settings' }).click();
  await app.sheet().getByRole('group', { name: group }).getByRole('button', { name, exact: true }).click();
  await app.sheet().getByRole('button', { name: 'Close' }).click();
}

test('the look follows the date, also with no holiday named', async ({ app, page }) => {
  await openAt(app, '2027-10-17', '&noholidays');
  await expect(html(app)).toHaveAttribute('data-season', 'october');
  await openAt(app, '2027-10-31');
  await choose(app, 'US holidays', 'Public only');
  await expect(page.locator('.day-number[aria-label$="Halloween"]')).toHaveCount(0);
  await expect(html(app)).toHaveAttribute('data-season', 'halloween');
  await expect(art(app)).toBeVisible();
});

test('the look changes at midnight by itself', async ({ app, page }) => {
  await page.clock.setSystemTime(new Date('2027-10-31T23:59:30-07:00'));
  await page.goto(`/?demo${app.isWall ? '&wall' : ''}`);
  await expect(html(app)).toHaveAttribute('data-season', 'halloween');
  await page.clock.runFor(40_000);
  await expect(html(app)).toHaveAttribute('data-season', 'november');
});

test('Settings turns the look off, and the app is plain again', async ({ app, page }) => {
  await openAt(app, '2027-12-22');
  const colors = () => page.evaluate(() => ['.rail', '.toolbar', '.now-part'].map((part) => getComputedStyle(document.querySelector(part)!).backgroundColor));
  const plain = ['rgb(233, 241, 247)', 'rgba(0, 0, 0, 0)', 'rgba(0, 0, 0, 0)'];
  for (const [i, color] of (await colors()).entries()) expect(color).not.toBe(plain[i]);
  await choose(app, 'Seasonal look', 'Off');
  await expect(page.locator('.season')).toHaveCount(0);
  await openAt(app, '2027-12-22');
  await expect(html(app)).not.toHaveAttribute('data-season');
  expect(await colors()).toEqual(plain);
  await choose(app, 'Seasonal look', 'On');
  await expect(html(app)).toHaveAttribute('data-season', 'christmas');
});

test('the drawings take no room from the controls, and each one that shows is whole', async ({ app, page }) => {
  await openAt(app, '2027-09-22');
  const sizes = app.isWall ? [[3440, 1440], [1280, 720], [1100, 700]] : [[375, 667], [320, 568]];
  for (const [width, height] of sizes) for (const view of ['Day', 'Week', 'Month']) {
    await page.setViewportSize({ width: width!, height: height! });
    await page.getByRole('button', { name: view, exact: true }).click();
    const places = () => page.locator('.toolbar').evaluate((bar) => [...bar.querySelectorAll('h1, button')].map((part) => { const { x, y } = part.getBoundingClientRect(); return [Math.round(x), Math.round(y)]; }));
    const withArt = await places();
    const cut = await page.locator('.season > div').evaluateAll((boxes) => boxes.flatMap((box) => {
      const edge = box.getBoundingClientRect();
      return [...box.querySelectorAll('svg')].map((svg) => svg.getBoundingClientRect())
        .filter((r) => r.width && r.top < edge.bottom && r.left < edge.right && (r.bottom > edge.bottom + 4 || r.right > edge.right + 4 || r.left < edge.left - 4 || r.top < edge.top - 4));
    }));
    expect(cut, `${view} at ${width}`).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth), `${view} at ${width}`).toBeLessThanOrEqual(width!);
    await page.addStyleTag({ content: '.season { display: none }' });
    expect(await places(), `${view} at ${width}`).toEqual(withArt);
    await page.locator('style').last().evaluate((style) => style.remove());
  }
});
