import type { Page } from '@playwright/test';
import { expect, test } from './app';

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
