import { expect, test } from '@playwright/test'

import { waitForHydration } from './helpers'

// Each top-level page is an ordinary page: it renders its own content and no other
// page's, fits the screen at desktop and phone widths in both themes, and raises no
// errors while it loads and hydrates. Home, Projects and Blog are views of one timeline,
// under the same header; the others are rail pages.
const pages = [
  { path: '/', heading: 'Daniel F. Gray', own: null },
  { path: '/about', heading: 'About', own: 'about' },
  { path: '/projects', heading: 'Daniel F. Gray', own: null },
  { path: '/blog', heading: 'Daniel F. Gray', own: null },
  { path: '/search?q=postgres', heading: 'Search', own: 'search' },
] as const
const railIds = ['about', 'search'] as const

for (const width of [1280, 390]) {
  for (const colorScheme of ['light', 'dark'] as const) {
    test.describe(`at ${width}px, ${colorScheme}`, () => {
      test.use({ viewport: { width, height: 800 }, colorScheme })

      for (const { path, heading, own } of pages) {
        test(`${path} shows only its own page`, async ({ page }) => {
          const errors: string[] = []
          page.on('pageerror', error => errors.push(error.message))
          page.on('console', message => {
            if (message.type() === 'error') errors.push(message.text())
          })

          await page.goto(path)
          const title = page.getByRole('heading', { level: 1, name: heading, exact: true })
          await expect(title).toBeVisible()
          await waitForHydration(
            page.getByRole('navigation', { name: 'Site' }).getByRole('link').first(),
          )

          expect(
            await page.evaluate(() => document.documentElement.classList.contains('dark')),
          ).toBe(colorScheme === 'dark')
          const present = await page.evaluate(
            ids => ids.filter(id => document.querySelector(`section#${id}`)),
            [...railIds],
          )
          expect(present).toEqual(own ? [own] : [])
          const overflow = await page.evaluate(
            () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
          )
          expect(overflow, 'horizontal overflow in px').toBeLessThanOrEqual(0)
          expect(errors).toEqual([])
        })
      }
    })
  }
}

test('the timeline lists posts by year, newest year first', async ({ page }) => {
  await page.goto('/')
  const years = await page.locator('main section h2').allTextContents()
  expect(years.length).toBeGreaterThan(1)
  expect(years.map(Number)).toEqual(years.map(Number).toSorted((a, b) => b - a))
  // Projects depend on GitHub answering; posts do not.
  await expect(page.locator('main a[href^="/blog/"]').first()).toBeVisible()
})
