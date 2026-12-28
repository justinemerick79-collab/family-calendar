import AxeBuilder from '@axe-core/playwright';
import { expect, test, type App } from './app';

/** Opens the form for a new event. The list has the searches that were sent. */
async function newEvent(app: App, options = '') {
  const searches: string[] = [];
  app.page.on('console', (message) => message.text().startsWith('findPlaces ') && searches.push(message.text().slice(11)));
  await app.open(options);
  await app.page.getByRole('button', { name: '+ Add' }).click();
  await app.sheet().getByLabel('Title').fill('Story hour');
  return { searches, field: app.sheet().getByLabel('Location'), list: app.sheet().getByRole('group', { name: 'Places' }) };
}
const save = (app: App) => app.sheet().getByRole('button', { name: 'Save' });
const openSaved = async (app: App) => {
  await expect(app.sheet()).toHaveCount(0);
  await app.day('January 13').first().click();
  await app.sheet().getByRole('button', { name: /Story hour/ }).click();
};

test('a tapped place gives its address, and the address opens the map on a phone', async ({ app, page }) => {
  const { searches, field, list } = await newEvent(app);
  await field.fill('ci');
  await page.waitForTimeout(700);
  expect(searches).toEqual([]);
  await field.pressSequentially('ty', { delay: 40 });
  await expect(list.getByRole('button')).toHaveCount(3);
  expect(searches).toEqual(['city']);
  await expect(list).toContainText('Google Maps');
  for (const button of await list.getByRole('button').all()) {
    await expect(button).toBeInViewport({ ratio: 1 });
    expect((await button.boundingBox())!.height).toBeGreaterThanOrEqual(app.isWall ? 76 : 44);
  }
  // Above the keyboard of a phone, which covers the lower half.
  if (!app.isWall) expect((await field.boundingBox())!.y).toBeLessThan(140);
  await list.getByRole('button', { name: /City Library/ }).click();
  await expect(field).toHaveValue('120 Main St, Springfield, IL 62701');
  await expect(list).toHaveCount(0);

  // More words after the address start no search.
  await field.fill('120 Main St, Springfield, IL 62701, Room 4');
  await page.waitForTimeout(700);
  expect(searches).toHaveLength(1);
  await save(app).click();
  await openSaved(app);
  const text = '120 Main St, Springfield, IL 62701, Room 4';
  await expect(app.sheet()).toContainText(text);
  const link = app.sheet().getByRole('link', { name: text });
  if (app.isWall) await expect(link).toHaveCount(0);
  else await expect(link).toHaveAttribute('href', `https://www.google.com/maps/search/?${new URLSearchParams({ api: '1', query: text })}`);
});

test('an older answer never replaces a newer one', async ({ app, page }) => {
  const { searches, field, list } = await newEvent(app);
  await field.fill('slow');
  await expect.poll(() => searches).toEqual(['slow']);
  await field.fill('library');
  await expect(list.getByRole('button')).toHaveText([/City Library/]);
  await page.waitForTimeout(1500);
  await expect(list.getByRole('button')).toHaveText([/City Library/]);
});

test('with no answer, the typed text is saved', async ({ app }) => {
  const { searches, field, list } = await newEvent(app, '&noplaces');
  await field.fill('City hall');
  await expect.poll(() => searches).toHaveLength(1);
  await expect(list).toHaveCount(0);
  await expect(app.sheet().getByRole('alert')).toHaveCount(0);
  await save(app).click();
  await openSaved(app);
  await expect(app.sheet()).toContainText('City hall');
});

test('if the address does not load, the typed text stays and a message says what to do', async ({ app }) => {
  const { field, list } = await newEvent(app, '&noaddress');
  await field.fill('city');
  await list.getByRole('button', { name: /City Library/ }).click();
  await expect(app.sheet().getByRole('alert')).toHaveText('The address did not load. Try again, or type it.');
  await expect(field).toHaveValue('city');
  await expect(save(app)).toBeEnabled();
});

test('a change in another field stays while the address loads', async ({ app }) => {
  const { field, list } = await newEvent(app);
  await field.fill('City Library');
  // Both in one step of the page, before the address can come.
  await list.getByRole('button', { name: /City Library/ }).evaluate((place: HTMLElement) => {
    place.click();
    const notes = document.querySelector<HTMLTextAreaElement>('[role=dialog] textarea')!;
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(notes, 'Bring books');
    notes.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await expect(field).toHaveValue('City Library, 120 Main St, Springfield, IL 62701');
  await expect(app.sheet().getByLabel('Notes')).toHaveValue('Bring books');
});

test('an old event starts no search, and Settings names the service', async ({ app, page }) => {
  const searches: string[] = [];
  page.on('console', (message) => message.text().startsWith('findPlaces ') && searches.push(message.text()));
  await app.open();
  await app.day('January 13').first().click();
  await app.sheet().getByRole('button', { name: /Dentist/ }).click();
  await app.sheet().getByRole('button', { name: 'Edit' }).click();
  await expect(app.sheet().getByLabel('Location')).toHaveValue('120 Main St');
  await page.waitForTimeout(700);
  expect(searches).toEqual([]);
  await app.sheet().getByRole('button', { name: 'Close' }).click();
  await page.getByRole('button', { name: 'Settings' }).first().click();
  const notice = app.sheet().getByRole('region', { name: 'Place search' });
  await expect(notice).toContainText('Google Maps');
  await expect(notice.getByRole('link')).toHaveCount(app.isWall ? 0 : 2);
});

for (const look of ['light', 'dark'] as const) {
  test(`the list of places has no accessibility failure, ${look}`, async ({ app, page }) => {
    await page.addInitScript((choice) => localStorage.setItem('family-calendar-look', JSON.stringify({ choice })), look);
    const { field, list } = await newEvent(app);
    await field.fill('city');
    await expect(list).toBeVisible();
    expect((await new AxeBuilder({ page }).include('[role=dialog]').withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze()).violations.map((v) => v.id)).toEqual([]);
    expect(await app.sheet().evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
  });
}
