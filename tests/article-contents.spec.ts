import { expect, test, type Page } from '@playwright/test'
import * as fs from 'fs'
import * as path from 'path'

import { waitForHydration } from './helpers'

// Every prerendered article, read the way react-router.config.ts reads them.
const slugs = fs
  .readdirSync(path.join(process.cwd(), 'src/content'))
  .filter(file => file.endsWith('.mdx'))
  .map(file => file.replace(/\.mdx$/, ''))

// The table of contents comes from the build, not from the page, so the server HTML
// already holds it. The rail and the phone disclosure each render a copy.
const contents = (page: Page) =>
  page.getByRole('navigation', { name: 'Contents', includeHidden: true })

/**
 * Opens a page as it stands before hydration: the server HTML with React's inline
 * scripts, which move the streamed article body into place, but no app bundle. Turning
 * JavaScript off is not the same state: the body then stays in a hidden streaming slot.
 * React can reveal the body after the load event, so this waits for the prose to fill.
 */
async function gotoUnhydrated(page: Page, url: string) {
  await page.route('**/assets/**/*.js', route => route.abort())
  await page.goto(url)
  await expect(page.locator('.article-prose > :not(template)').first()).toBeAttached()
}

test.describe('before hydration', () => {
  // The headings an article renders as its sections are the h2 and h3 placed directly in
  // the prose. Each one, in order, is a contents link to its own id.
  for (const slug of slugs) {
    test(`${slug} lists the sections it renders`, async ({ page }) => {
      await gotoUnhydrated(page, `/blog/${slug}`)
      const links = await contents(page)
        .first()
        .locator('a')
        .evaluateAll(anchors =>
          anchors.map(a => ({ href: a.getAttribute('href'), text: a.textContent })),
        )
      const sections = await page
        .locator('.article-prose > :is(h2, h3)')
        .evaluateAll(headings => headings.map(h => ({ id: h.id, text: h.textContent ?? '' })))

      expect(links.map(link => link.href)).toEqual(sections.map(section => `#${section.id}`))
      links.forEach((link, i) => expect(sections[i]?.text).toContain(link.text))
    })
  }

  test('rest-js has its contents list in both the rail and the phone disclosure', async ({
    page,
  }) => {
    await gotoUnhydrated(page, '/blog/rest-js')
    await expect(contents(page)).toHaveCount(2)
    await expect(contents(page).locator('a[href="#the-server"]')).toHaveCount(2)
  })
})

async function firstParagraphY(page: Page) {
  await page.evaluate(() => document.fonts.ready)
  return page
    .locator('.article-prose > p')
    .first()
    .evaluate(p => p.getBoundingClientRect().y)
}

// On a phone the "contents" disclosure sits above the prose. It is in the server HTML, so
// the first paragraph has the same y before hydration and after it.
test('the phone contents line does not move the prose on hydration', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 375, height: 800 } })

  const before = await context.newPage()
  await gotoUnhydrated(before, '/blog/rest-js')
  await expect(before.getByText('contents', { exact: true })).toBeVisible()
  const unhydratedY = await firstParagraphY(before)

  const after = await context.newPage()
  // A production build reports a hydration mismatch as an uncaught (minified) page error.
  const pageErrors: string[] = []
  after.on('pageerror', error => pageErrors.push(error.message))
  await after.goto('/blog/rest-js')
  await waitForHydration(after.getByText('contents', { exact: true }))
  const hydratedY = await firstParagraphY(after)
  await context.close()

  expect(hydratedY).toBe(unhydratedY)
  expect(pageErrors).toEqual([])
})

// The rail's contents mark the section in view: the last heading whose top has scrolled
// above a quarter of the viewport.
test('the contents highlight the section in view on rest-js', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 })
  await page.goto('/blog/rest-js')
  const rail = contents(page).filter({ visible: true })
  await waitForHydration(rail.locator('a').first())

  // Down to a later section, then back up to the first.
  await page.locator('#the-database').evaluate(heading => heading.scrollIntoView())
  await expect(rail.locator('a[aria-current]')).toHaveAttribute('href', '#the-database')
  await page.locator('#the-server').evaluate(heading => heading.scrollIntoView())
  await expect(rail.locator('a[aria-current]')).toHaveAttribute('href', '#the-server')
})
