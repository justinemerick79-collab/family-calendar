import { expect, test as base, type Page } from '@playwright/test';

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
  async openList(name: 'Groceries' | 'Chores' | 'Notes') {
    const place = this.isWall ? this.page.getByRole('group', { name: 'Lists' }) : this.page.getByRole('navigation', { name: 'Sections' });
    await place.getByRole('button', { name }).click();
  }

  sheet = () => this.page.getByRole('dialog');
  day = (name: string) => this.page.getByRole('button', { name: new RegExp(`${name}, \\d+ event`) });
}

export const test = base.extend<{ app: App }, { apart: void }>({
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
