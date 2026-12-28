import { expect, test as base, type Browser, type Page } from '@playwright/test';

/** The demo builds its events around today, so each test starts at the same Wednesday morning. */
const START = new Date('2027-01-13T08:00:00-08:00');

export class App {
  constructor(readonly page: Page, readonly isWall: boolean) {}

  async open(options = '') {
    await this.page.goto(`/?demo${this.isWall ? '&wall' : ''}${options}`);
    await expect(this.page.getByRole('heading', { name: 'January 2027' })).toBeVisible();
    await expect(this.page.locator('.view')).toHaveAttribute('aria-busy', 'false');
  }

  /** Phones show one part at a time, from the bottom bar. The wall has tabs in the sidebar. */
  async openList(name: 'Groceries' | 'Tasks' | 'Notes') {
    const place = this.isWall ? this.page.getByRole('group', { name: 'Lists' }) : this.page.getByRole('navigation', { name: 'Sections' });
    await place.getByRole('button', { name }).click();
  }

  sheet = () => this.page.getByRole('dialog');
  day = (name: string) => this.page.getByRole('button', { name: new RegExp(`${name}, \\d+ event`) });
}

/** On this Mac about one Chrome in 40 opens and never answers, also with no test (measured 2026-12-27). That one is replaced before a test
 * uses it. No test runs twice, so this hides no defect of the app. */
async function openChrome(open: () => Promise<Browser>): Promise<Browser> {
  for (let left = 2; ; left--) {
    const browser = await open();
    const context = browser.newContext();
    const answers = await Promise.race([context.then(() => true), new Promise<false>((done) => setTimeout(() => done(false), 8000))]);
    if (answers) {
      await (await context).close();
      return browser;
    }
    context.catch(() => {});
    void browser.close().catch(() => {});
    if (left === 0) throw new Error('Chrome did not answer three times.');
  }
}

export const test = base.extend<{ app: App }, { apart: void }>({
  browser: [async ({ playwright, channel, headless }, use) => {
    const browser = await openChrome(() => playwright.chromium.launch({ channel, headless }));
    await use(browser);
    await browser.close();
  }, { scope: 'worker', timeout: 60_000 }],
  // When five Chromes start together on this Mac, about one in 30 opens and never answers. 400 ms apart, none of 215 did (2026-12-25).
  apart: [async ({}, use, info) => {
    await new Promise((done) => setTimeout(done, info.parallelIndex * 400));
    await use();
  }, { scope: 'worker', auto: true }],
  app: async ({ page }, use, info) => {
    const problems: string[] = [];
    page.on('pageerror', (error) => problems.push(error.message));
    page.on('console', (message) => message.type() === 'error' && problems.push(message.text()));
    await page.emulateMedia({ colorScheme: 'light' });
    await page.clock.install({ time: START });
    await use(new App(page, info.project.name === 'wall'));
    expect(problems, 'errors in the browser console').toEqual([]);
  },
});
export { expect };
