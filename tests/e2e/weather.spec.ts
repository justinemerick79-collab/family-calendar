import { expect, test, type App } from './app';

const weather = (app: App) => app.page.locator('.sidebar .weather');
const HOUR = 3_600_000;

/** Opens the app again after some hours, with a weather service that does not answer. */
async function later(app: App, hours: number) {
  await expect(weather(app)).toContainText('°');
  await app.page.clock.setSystemTime(Date.parse('2027-01-13T08:00:00-08:00') + hours * HOUR);
  await app.open('&noweather');
}

test('the weather is with the date, and a tap shows the hours and the days', async ({ app, page }) => {
  await app.open();
  await expect(weather(app)).toContainText('42°');
  await expect(weather(app)).toContainText('High 55°, low 32°');
  await expect(weather(app)).toContainText('Rain 60%');
  await expect(weather(app)).not.toContainText('From');
  await weather(app).click();
  const card = app.sheet();
  await expect(card).toContainText('42°, partly cloudy');
  await expect(card.locator('.weather-hours li')).toHaveCount(12);
  await expect(card.locator('.weather-hours li').first()).toContainText('9 AM');
  await expect(card.locator('.weather-days li')).toHaveCount(7);
  await expect(card.locator('.weather-days li').first()).toContainText('Thursday');
  await expect(card).toContainText('Weather by Open-Meteo.com');
  await expect(card.getByRole('link')).toHaveCount(app.isWall ? 0 : 1);
  if (!app.isWall) return;
  const [box, clock] = [(await card.boundingBox())!, (await page.locator('.clock').boundingBox())!];
  expect(box.x + box.width).toBeLessThan(clock.x);
});

test('old weather says from when it is, and after a day there is none', async ({ app }) => {
  await app.open();
  await later(app, 3);
  await expect(weather(app)).toContainText('From 8:00 AM');
  await expect(weather(app)).toContainText('49°');
  await app.page.clock.setSystemTime(Date.parse('2027-01-14T09:00:00-08:00'));
  await app.open('&noweather');
  await expect(weather(app)).toHaveText('No weather');
  await weather(app).click();
  await app.sheet().getByRole('button', { name: 'Try again' }).click();
  await expect(app.sheet().getByRole('button', { name: 'Try again' })).toBeEnabled();
  await expect(app.sheet()).toContainText('No weather now.');
});

test('with no town there is no weather, until a town is chosen in Settings', async ({ app, page }) => {
  await app.open('&notown');
  await expect(weather(app)).toHaveCount(0);
  await page.getByRole('button', { name: 'Settings' }).click();
  const part = app.sheet().getByRole('region', { name: 'Weather' });
  const field = part.getByLabel('Town or ZIP code');
  await field.fill('Nowhere');
  await part.getByRole('button', { name: 'Find' }).click();
  await expect(part.getByRole('alert')).toHaveText('No place found. Check the name.');
  await expect(field).toHaveValue('Nowhere');
  await field.fill('Springfield');
  await part.getByRole('button', { name: 'Find' }).click();
  await expect(part.getByRole('group', { name: 'Places' }).getByRole('button')).toHaveCount(3);
  await expect(part).toContainText('Places by GeoNames');
  await part.getByRole('button', { name: 'Springfield, Missouri' }).click();
  await expect(part).toContainText('Springfield, Missouri');
  await app.sheet().getByRole('button', { name: 'Close' }).click();
  await expect(weather(app)).toContainText('42°');
  await page.getByRole('button', { name: 'Settings' }).click();
  await part.getByRole('button', { name: 'Remove town' }).click();
  await app.sheet().getByRole('button', { name: 'Close' }).click();
  await expect(weather(app)).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem('family-calendar-weather'))).toBeNull();
});

test('a town that is not saved says so', async ({ app, page }) => {
  await app.open('&fail');
  await page.getByRole('button', { name: 'Settings' }).click();
  const part = app.sheet().getByRole('region', { name: 'Weather' });
  await part.getByRole('button', { name: 'Remove town' }).click();
  await expect(part.getByRole('alert')).toContainText('Not saved.');
});

test('all of a full day shows on the wall, and the list keeps its third', async ({ app, page }) => {
  await app.open();
  const today = page.locator('.today-part');
  await expect(today.locator('.chip')).toHaveCount(6);
  await expect(today).toContainText('6 events');
  await expect(weather(app)).toContainText('42°');
  if (!app.isWall) return;
  expect(await today.evaluate((el) => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(0);
  const third = page.viewportSize()!.height / 3;
  expect((await page.locator('.lists-part').boundingBox())!.height).toBeGreaterThanOrEqual(third - 1);
  await page.getByRole('button', { name: 'Timer' }).click();
  await page.getByRole('button', { name: 'Start 15 minutes' }).click();
  await expect(page.locator('.timer-small')).toBeVisible();
  expect((await page.locator('.lists-part').boundingBox())!.height).toBeGreaterThanOrEqual(third - 1);
});

test('on an empty day the list has most of the sidebar', async ({ app, page }) => {
  await app.open();
  await expect(page.locator('.today-part .chip')).toHaveCount(6);
  await page.clock.setSystemTime(Date.parse('2027-01-13T23:30:00-08:00'));
  await page.clock.runFor(6000);
  await expect(page.locator('.today-part')).toContainText('Nothing else today.');
  await expect(page.locator('.today-head')).not.toContainText('event');
  if (app.isWall) expect((await page.locator('.lists-part').boundingBox())!.height).toBeGreaterThan(page.viewportSize()!.height / 2);
});

test('the widest clock and the longest weather have room next to each other on the wall', async ({ app, page }) => {
  if (!app.isWall) return;
  await app.open();
  await expect(weather(app)).toContainText('42°');
  await page.clock.setSystemTime(Date.parse('2027-01-13T12:44:00-08:00'));
  await page.clock.runFor(6000);
  await expect(page.locator('.clock')).toHaveText('12:44 PM');
  await page.locator('.weather-more > span').first().evaluate((el) => (el.textContent = 'High 108°, low 100°'));
  const widthOfWords = await page.locator('.clock').evaluate((el) => {
    const range = document.createRange();
    range.selectNodeContents(el);
    return range.getBoundingClientRect().right;
  });
  expect(widthOfWords).toBeLessThan((await weather(app).boundingBox())!.x - 10);
});

test('a copy from yesterday does not say "No weather" before the new answer', async ({ app, page }) => {
  await app.open();
  await expect(weather(app)).toContainText('42°');
  await page.clock.setSystemTime(Date.parse('2027-01-15T08:00:00-08:00'));
  await page.addInitScript(() => {
    new MutationObserver(() => document.title !== 'Flashed' && document.querySelector('.weather')?.textContent?.includes('No weather') && (document.title = 'Flashed')).observe(document, { childList: true, subtree: true });
  });
  await app.open();
  await expect(weather(app)).toContainText('42°');
  await expect(page).not.toHaveTitle('Flashed');
});
