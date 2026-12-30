import type { Page } from '@playwright/test';
import { expect, test, type App } from './app';

/** What each dialog is for is in Sheet.tsx: look in a card, change in a panel, and a question before a delete. */
const boxOf = async (page: Page, selector: string) => (await page.locator(selector).boundingBox())!;

test('a day opens in a card next to it, and its events open at the same side', async ({ app, page }) => {
  await app.open();
  const day = page.locator('.cell.today');
  const cell = (await day.boundingBox())!;
  await app.day('Wednesday, January 13').click();
  const card = await boxOf(page, '.sheet');
  const { width, height } = page.viewportSize()!;
  if (app.isWall) {
    expect(card.x).toBeGreaterThanOrEqual(cell.x + cell.width);
    expect(card.x - (cell.x + cell.width)).toBeLessThan(40);
  } else {
    expect(card.x).toBe(0);
    expect(card.y + card.height).toBeCloseTo(height, 0);
  }
  await app.sheet().getByRole('button', { name: /Dentist/ }).click();
  await expect(app.sheet()).toHaveAccessibleName('Dentist');
  if (app.isWall) expect((await boxOf(page, '.sheet')).x).toBe(card.x);
  await page.mouse.click(app.isWall ? width - 20 : 20, 20);
  await expect(app.sheet()).toHaveCount(0);
});

test('a card is always fully on the screen', async ({ app, page }) => {
  await app.open();
  const sizes = app.isWall ? [[3440, 1440], [1280, 720], [950, 700]] : [[430, 932], [375, 667], [320, 568]];
  for (const [width, height] of sizes) {
    await page.setViewportSize({ width: width!, height: height! });
    for (const name of ['Sunday, December 27', 'Saturday, January 2', 'Wednesday, January 13', 'Saturday, February 6']) {
      await app.day(name).click();
      const card = await boxOf(page, '.sheet');
      expect(card.x, name).toBeGreaterThanOrEqual(0);
      expect(card.y, name).toBeGreaterThanOrEqual(0);
      expect(card.x + card.width, name).toBeLessThanOrEqual(width!);
      expect(card.y + card.height, name).toBeLessThanOrEqual(height!);
      await app.sheet().getByRole('button', { name: 'Close' }).click();
    }
  }
});

test('a form is a panel at the right, a tap outside keeps it, and the wall keyboard is beside it', async ({ app, page }) => {
  await app.open();
  await page.getByRole('button', { name: '+ Add' }).click();
  const panel = await boxOf(page, '.sheet');
  const { width, height } = page.viewportSize()!;
  expect(panel.x + panel.width).toBe(width);
  expect(panel.height).toBe(height);
  await app.sheet().getByLabel('Title').click();
  if (!app.isWall) return expect(panel.x).toBe(0);
  for (const size of [{ width: 3440, height: 1440 }, { width: 1280, height: 720 }]) {
    await page.setViewportSize(size);
    const keys = await boxOf(page, '.keyboard');
    expect(keys.x + keys.width).toBeLessThanOrEqual((await boxOf(page, '.sheet')).x + 1);
    const last = (await page.locator('.keyboard').getByRole('button', { name: 'Hide keyboard' }).boundingBox())!;
    expect(last.x + last.width).toBeLessThanOrEqual(keys.x + keys.width);
  }
  await page.locator('.keyboard').getByRole('button', { name: 'q' }).click();
  await page.mouse.click(300, 30);
  await expect(app.sheet().getByLabel('Title')).toHaveValue(/q/i);
});

test('a delete asks in the center, and a no goes back', async ({ app, page }) => {
  await app.open();
  await app.day('Wednesday, January 13').click();
  await app.sheet().getByRole('button', { name: /Dentist/ }).click();
  await app.sheet().getByRole('button', { name: 'Delete' }).click();
  await expect(app.sheet()).toHaveAccessibleName('Delete Dentist?');
  const ask = await boxOf(page, '.sheet');
  const { width, height } = page.viewportSize()!;
  expect(Math.abs(ask.x + ask.width / 2 - width / 2)).toBeLessThan(2);
  expect(Math.abs(ask.y + ask.height / 2 - height / 2)).toBeLessThan(2);
  await page.mouse.click(10, 10);
  await expect(app.sheet()).toHaveAccessibleName('Dentist');
});

test('a no to deleting a note keeps the words that were typed', async ({ app, page }) => {
  await app.open();
  await app.openList('Notes');
  await page.locator('.note').first().click();
  await app.sheet().getByRole('textbox').fill('New words');
  await app.sheet().getByRole('button', { name: 'Delete note' }).click();
  await app.sheet().last().getByRole('button', { name: 'Keep it' }).click();
  await expect(app.sheet()).toHaveCount(1);
  await expect(app.sheet().getByRole('textbox')).toHaveValue('New words');
});

/** Opens a window with many controls. */
const FORMS: [string, (app: App) => Promise<void>][] = [
  ['Settings', (app) => app.page.getByRole('button', { name: 'Settings' }).click()],
  ['Add school', async (app) => {
    await app.page.getByRole('button', { name: 'Settings' }).click();
    await app.page.getByRole('button', { name: 'Add school' }).click();
  }],
  ['New event', (app) => app.page.getByRole('button', { name: '+ Add', exact: true }).click()],
  ['New routine', async (app) => {
    await app.openList('Tasks');
    await app.page.getByRole('button', { name: 'Add task' }).click();
    await app.page.getByRole('button', { name: 'Routine', exact: true }).click();
  }],
];

for (const [name, open] of FORMS) {
  test(`in "${name}" nothing touches, and each button has the full size for a finger`, async ({ app, page }) => {
    await app.open('&linked');
    await open(app);
    const form = page.getByRole('dialog', { name, exact: true });
    await expect(form).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    const wrong = await form.locator('.sheet-body').evaluate((body, least) => {
      const seen = (selector: string) => [...body.querySelectorAll<HTMLElement>(selector)].filter((el) => el.offsetWidth);
      const nameOf = (el: HTMLElement) => el.ariaLabel || el.textContent || el.tagName;
      const all = seen('button, input, h3');
      const close = all.flatMap((a, i) => all.slice(i + 1).flatMap((b) => {
        const [p, q] = [a.getBoundingClientRect(), b.getBoundingClientRect()];
        const space = Math.max(q.left - p.right, p.left - q.right, q.top - p.bottom, p.top - q.bottom);
        // The two halves of a switch between forms stand together on purpose.
        return space > 3.5 || a.closest('.segmented') ? [] : [`${nameOf(a)} | ${nameOf(b)}: ${space}`];
      }));
      const small = seen('button').flatMap((el) => {
        el.scrollIntoView({ block: 'center', behavior: 'instant' });
        const { left, right, top, bottom } = el.getBoundingClientRect();
        const at = (y: number) => document.elementFromPoint((left + right) / 2, y)?.closest('button') === el;
        const middle = (top + bottom) / 2;
        return at(middle + least / 2 - 1.5) && at(middle - least / 2 + 1.5) ? [] : [`${nameOf(el)} is small`];
      });
      return [...close, ...small];
    }, app.isWall ? 76 : 44);
    expect(wrong).toEqual([]);
  });
}

test('the end of a window is in sight, above the bottom bar of a phone', async ({ app, page }) => {
  await app.open();
  await page.getByRole('button', { name: 'Settings' }).click();
  const last = app.sheet().getByText('The wall screen gets its own');
  await last.scrollIntoViewIfNeeded();
  expect(await last.evaluate((el) => {
    // The page behind a window is inert, and a search by point looks through it. The eye does not.
    document.querySelector<HTMLElement>('.layout')!.inert = false;
    const { left, bottom } = el.getBoundingClientRect();
    return document.elementFromPoint(left + 5, bottom - 3) === el;
  })).toBe(true);
});
