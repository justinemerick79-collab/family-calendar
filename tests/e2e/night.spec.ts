import AxeBuilder from '@axe-core/playwright';
import { expect, test } from './app';

test('a person changes the night hours, and two equal times are refused', async ({ app, page }) => {
  await app.open();
  await page.getByRole('button', { name: 'Settings' }).click();
  const part = page.getByRole('region', { name: 'Wall screen at night' });
  const time = (name: string) => part.getByLabel(name, { exact: !app.isWall }).and(part.locator(app.isWall ? 'button' : 'input'));
  if (app.isWall) {
    await expect(time('From: ')).toHaveText('10 PM');
    await time('From: ').click();
    await part.getByRole('button', { name: '6', exact: true }).click();
    await part.getByRole('button', { name: 'AM', exact: true }).click();
  } else {
    await expect(time('From')).toHaveValue('22:00');
    await time('From').fill('06:00');
  }
  await expect(part.getByRole('alert')).toHaveText('Choose two different times.');
  if (app.isWall) {
    await part.getByRole('button', { name: '9', exact: true }).click();
    await part.getByRole('button', { name: 'PM', exact: true }).click();
    // The words on all buttons of the picker can be read.
    expect((await new AxeBuilder({ page }).include('.picker').withRules(['color-contrast']).analyze()).violations).toEqual([]);
    await part.getByRole('button', { name: 'Done' }).click();
  } else await time('From').fill('21:00');
  await expect(part.getByRole('alert')).toHaveCount(0);

  await page.getByRole('dialog', { name: 'Settings' }).getByRole('button', { name: 'Close' }).click();
  await page.getByRole('button', { name: 'Settings' }).click();
  if (app.isWall) await expect(time('From: ')).toHaveText('9 PM');
  else await expect(time('From')).toHaveValue('21:00');
  await part.getByRole('switch', { name: 'Turn the screen off' }).click();
  await expect(part.locator('.when-row')).toHaveCount(0);
});

test('only the page that the Pi opened sends the hours: at the start, at a change and each hour', async ({ app, page }) => {
  const sent: unknown[] = [];
  await page.route('http://127.0.0.1:8477/**', (route) => {
    sent.push(route.request().postDataJSON());
    return route.fulfill({ status: 204, headers: { 'Access-Control-Allow-Origin': '*' } });
  });
  await app.open();
  await page.clock.runFor(1000);
  expect(sent).toEqual([]);
  if (!app.isWall) return;

  const first = { on: true, from: '22:00', until: '06:00' };
  await page.goto('/?demo&wall=pi');
  await expect.poll(() => sent).toEqual([first]);
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByRole('switch', { name: 'Turn the screen off' }).click();
  await expect.poll(() => sent).toEqual([first, { ...first, on: false }]);
  await page.clock.fastForward(61 * 60_000);
  await expect.poll(() => sent.length).toBe(3);
});

test('Settings on the wall says when the screen did not get the hours', async ({ app, page }) => {
  if (!app.isWall) return;
  // A real failure would also write in the console, and that fails each test.
  await page.addInitScript(() => {
    const real = window.fetch;
    window.fetch = (to, options) => (String(to).includes(':8477') ? Promise.reject(new TypeError('Failed to fetch')) : real(to, options));
  });
  await page.goto('/?demo&wall=pi');
  await page.getByRole('button', { name: 'Settings' }).click();
  await expect(page.getByText('The screen did not get the new times.')).toBeVisible();
});
