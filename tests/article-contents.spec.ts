import { expect, test, type Page } from '@playwright/test'
import * as fs from 'fs'
import * as path from 'path'

import { waitForHydration } from './helpers'

declare global {
  interface Window {
    // React Router's browser router, which HydratedRouter puts on window.
    __reactRouterDataRouter?: { state: { initialized: boolean } }
  }
}

// Every prerendered article, read the way react-router.config.ts reads them.
const slugs = fs
  .readdirSync(path.join(process.cwd(), 'src/content'))
  .filter(file => file.endsWith('.mdx'))
  .map(file => file.replace(/\.mdx$/, ''))

// The table of contents comes from the build, not from the page, so the server HTML
// already holds it in the rail. On a phone the contents are a menu behind a button.
const contents = (page: Page) =>
  page.getByRole('navigation', { name: 'Contents', includeHidden: true })

/** Opens a page as it stands before hydration: the server HTML, with no app bundle. */
async function gotoUnhydrated(page: Page, url: string) {
  await page.route('**/assets/**/*.js', route => route.abort())
  await page.goto(url)
}

// The server HTML holds each article body in place, so a reader without JavaScript
// gets the prose.
test.describe('with JavaScript off', () => {
  test.use({ javaScriptEnabled: false })

  for (const slug of slugs) {
    test(`${slug} shows its first paragraph`, async ({ page }) => {
      await page.goto(`/blog/${slug}`)
      await expect(page.locator('.article-prose p').first()).toBeVisible()
    })
  }

  // Two Scrollycoding panels (full-bleed) and a CodeWithTabs panel, highlighted at build time.
  test('rest-js shows its code panels', async ({ page }) => {
    await page.goto('/blog/rest-js')
    const scrollycoding = page.locator('.article-prose > .full-bleed pre')
    await expect(scrollycoding.filter({ hasText: "import express from 'express'" })).toBeVisible()
    await expect(scrollycoding.filter({ hasText: "import { db } from './db'" })).toBeVisible()
    await expect(page.getByRole('tabpanel').locator('pre', { hasText: 'services:' })).toBeVisible()
  })
})

// The heading is in the server HTML, so the browser finds the fragment while it parses
// the page. Hydration must leave the scroll where the browser put it.
test('a deep link lands with its heading at the top', async ({ page }) => {
  await page.goto('/blog/rest-js#the-database')
  const heading = page.locator('#the-database')
  await waitForHydration(heading)
  await page.evaluate(() => document.fonts.ready)
  const { top, margin } = await heading.evaluate(h => ({
    top: h.getBoundingClientRect().top,
    margin: parseFloat(getComputedStyle(h).scrollMarginTop),
  }))
  expect(Math.abs(top - margin)).toBeLessThanOrEqual(1)
})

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

  test('rest-js has its contents list in the rail and its phone contents button', async ({
    page,
  }) => {
    await gotoUnhydrated(page, '/blog/rest-js')
    await expect(contents(page)).toHaveCount(1)
    await expect(contents(page).locator('a[href="#the-server"]')).toHaveCount(1)
    await expect(
      page.getByRole('button', { name: 'Jump to section', includeHidden: true }),
    ).toHaveCount(1)
  })
})

// On a phone the contents are a menu in the corner, named for the section in view. A
// section picked from it lands at the top, as a rail link does.
test('the phone contents menu jumps to a section', async ({ browser }) => {
  const context = await browser.newContext({
    viewport: { width: 375, height: 800 },
    hasTouch: true,
  })
  const page = await context.newPage()
  // A production build reports a hydration mismatch as an uncaught (minified) page error.
  const pageErrors: string[] = []
  page.on('pageerror', error => pageErrors.push(error.message))
  await page.goto('/blog/rest-js')
  const menuButton = page.getByRole('button', { name: 'Jump to section' })
  await waitForHydration(menuButton)
  await menuButton.click()
  await page.getByRole('menuitem', { name: 'The database' }).click()

  const heading = page.locator('#the-database')
  await expect
    .poll(() =>
      heading.evaluate(h => {
        const margin = parseFloat(getComputedStyle(h).scrollMarginTop)
        return Math.abs(h.getBoundingClientRect().top - margin) <= 1
      }),
    )
    .toBe(true)
  await expect(page).toHaveURL(/#the-database$/)
  await expect(menuButton).toContainText('The database')
  await context.close()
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

// Hydration waits for the article's code chunk; the server HTML shows the body in the
// meantime. A scroll made before the chunk arrives must stay where the reader put it.
test('a scroll made while the article body loads is kept', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 })
  let releaseChunk!: () => void
  const chunkHeld = new Promise<void>(resolve => (releaseChunk = resolve))
  let chunkRequested = false
  await page.route(/\/assets\/rest-js-[^/]*\.js$/, async route => {
    chunkRequested = true
    await chunkHeld
    await route.continue()
  })

  await page.goto('/blog/rest-js', { waitUntil: 'domcontentloaded' })
  await expect.poll(() => chunkRequested, { message: 'the article body chunk was held' }).toBe(true)
  const heading = page.locator('#the-database')
  await heading.evaluate(element => element.scrollIntoView())
  expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(0)

  // A router still finishing its first load would restore the scroll it saved when that
  // load began, after the chunk arrives. The test waits past that point: the body has
  // hydrated, the router reports its first load done, and the main thread has gone idle,
  // which it does only after React commits the router's render.
  releaseChunk()
  await waitForHydration(page.locator('.article-prose > p').first())
  await page.waitForFunction(() => window.__reactRouterDataRouter?.state.initialized === true)
  await page.evaluate(
    () => new Promise(done => requestIdleCallback(() => requestIdleCallback(done))),
  )
  // The heading is still near the top of the view. scrollY itself can change: when content
  // above the heading grows, the browser's scroll anchoring moves scrollY to keep it in place.
  const top = await heading.evaluate(element => element.getBoundingClientRect().top)
  expect(top).toBeGreaterThanOrEqual(0)
  expect(top).toBeLessThan(900 / 4)
})

type Layout = { pres: number; height: number }

/**
 * The article's code blocks and the page height, once every font has loaded. An Editor is
 * left out of the count: it renders its code as a `pre` on the server and swaps in CodeMirror,
 * at the same height, once it mounts.
 */
async function measureLayout(page: Page): Promise<Layout> {
  await page.evaluate(() => document.fonts.ready)
  return page.evaluate(() => ({
    pres: document.querySelectorAll('.article-prose pre:not(.editor-placeholder pre)').length,
    height: document.documentElement.scrollHeight,
  }))
}

/**
 * The layout once it has held still for two seconds. A component can finish its render after
 * hydration (a chunk it loads, an effect that resolves later), and the page settles only then.
 * Network idle does not mark that point: an article with an Editor keeps the network busy.
 */
async function settledLayout(page: Page): Promise<Layout> {
  let layout = await measureLayout(page)
  let stableSince = Date.now()
  while (Date.now() - stableSince < 2_000) {
    await page.waitForTimeout(100)
    const next = await measureLayout(page)
    if (next.pres !== layout.pres || next.height !== layout.height) stableSince = Date.now()
    layout = next
  }
  return layout
}

// The server HTML renders every code panel the client renders, highlighted, so the page
// keeps its height when it hydrates.
test.describe('hydration keeps the layout', () => {
  test.use({ viewport: { width: 1280, height: 900 } })

  for (const slug of slugs) {
    test(`${slug} has the same code blocks and height before and after hydration`, async ({
      page,
    }) => {
      await gotoUnhydrated(page, `/blog/${slug}`)
      const before = await measureLayout(page)

      // A production build reports a hydration mismatch (React #418, #423) as a page error.
      const pageErrors: string[] = []
      const hydrationLogs: string[] = []
      page.on('pageerror', error => pageErrors.push(error.message))
      page.on('console', message => {
        if (message.type() === 'error' && /#41[89]|#42[35]|hydrat/i.test(message.text()))
          hydrationLogs.push(message.text())
      })
      await page.unroute('**/assets/**/*.js')
      await page.goto(`/blog/${slug}`)
      await waitForHydration(page.locator('.article-prose > :first-child'))
      await page.waitForFunction(() => window.__reactRouterDataRouter?.state.initialized === true)
      const after = await settledLayout(page)

      test
        .info()
        .annotations.push({ type: 'layout', description: JSON.stringify({ before, after }) })
      expect(after.pres).toBe(before.pres)
      expect(Math.abs(after.height - before.height)).toBeLessThan(50)
      expect(pageErrors).toEqual([])
      expect(hydrationLogs).toEqual([])
    })
  }
})
