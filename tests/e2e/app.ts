import { expect, test as base, type Browser, type Locator, type Page } from '@playwright/test';

/** The demo builds its events around today, so each test starts at the same Wednesday morning. */
const START = new Date('2027-01-13T08:00:00-08:00');

export class App {
  constructor(readonly page: Page, readonly isWall: boolean) {}

  async open(options = '') {
    await this.page.goto(`/?demo${this.isWall ? '&wall' : ''}${options}`);
    await expect(this.page.getByRole('heading', { name: 'January 2027' })).toBeVisible();
    await expect(this.page.locator('.view')).toHaveAttribute('aria-busy', 'false');
  }

  async openList(name: 'Groceries' | 'Tasks' | 'Notes') {
    await this.page.getByRole('navigation', { name: 'Sections' }).getByRole('button', { name }).click();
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
/** The controls that touch each other, or are too small for a finger. */
export const crowded = (part: Locator, isWall: boolean) => part.evaluate((body, [least, apart]) => {
  const seen = (selector: string) => [...body.querySelectorAll<HTMLElement>(selector)].filter((el) => el.offsetWidth);
  const nameOf = (el: HTMLElement) => el.ariaLabel || el.textContent || el.tagName;
  const all = seen('button, input, h3');
  const close = all.flatMap((a, i) => all.slice(i + 1).flatMap((b) => {
    const [p, q] = [a.getBoundingClientRect(), b.getBoundingClientRect()];
    const space = Math.max(q.left - p.right, p.left - q.right, q.top - p.bottom, p.top - q.bottom);
    // Two lines of one list, the halves of a switch, and a field with its own button stand together on purpose.
    const joined = ['.rows', '.title-rows', '.segmented', '.add-item'].some((one) => a.closest(one) && a.closest(one) === b.closest(one));
    return space > apart! || a.contains(b) || joined ? [] : [`${nameOf(a)} | ${nameOf(b)}: ${space}`];
  }));
  // Words that do not fit go over the edge of their button.
  const cut = seen('button').filter((el) => el.scrollWidth > el.clientWidth + 1 && !el.querySelector('.clamp')).map((el) => `${nameOf(el)} is cut`);
  const small = seen('button').flatMap((el) => {
    el.scrollIntoView({ block: 'center', behavior: 'instant' });
    const { left, right, top, bottom } = el.getBoundingClientRect();
    const at = (y: number) => document.elementFromPoint((left + right) / 2, y)?.closest('button') === el;
    const middle = (top + bottom) / 2;
    return at(middle + least! / 2 - 1.5) && at(middle - least! / 2 + 1.5) ? [] : [`${nameOf(el)} is small`];
  });
  return [...close, ...cut, ...small];
}, isWall ? [76, 7.5] : [44, 3.5]);

export { expect };
