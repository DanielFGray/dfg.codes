import { expect, test, type Page } from '@playwright/test'

import { tagButton, waitForHydration } from './helpers'

// The page motion (src/components/page-motion.ts): each moment starts a view transition
// whose animations come from page-motion.css. A recorder wraps startViewTransition and
// lists, for each transition, the moment on <html> and the view-transition pseudo-elements
// that run an animation once they exist (`ready`). Under reduced motion that list must be
// empty. It also keeps the first prose paragraph as the DOM holds it when the update
// callback is done (`updateCallbackDone`): the browser captures the new view from that DOM.

type Recorded = {
  moment: string | null
  animations: string[] | null
  firstParagraph: string | null
  finished: boolean
}

declare global {
  interface Window {
    __transitions: Recorded[]
  }
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    window.__transitions = []
    const start = document.startViewTransition.bind(document)
    document.startViewTransition = (...args: Parameters<typeof start>) => {
      const transition = start(...args)
      const recorded: Recorded = {
        moment: document.documentElement.dataset.moment ?? null,
        animations: null,
        firstParagraph: null,
        finished: false,
      }
      window.__transitions.push(recorded)
      void transition.updateCallbackDone.then(() => {
        recorded.firstParagraph =
          document.querySelector('.article-prose p')?.textContent?.trim() ?? null
      })
      void transition.ready.then(
        () => {
          // Only the moment's own animations: the tag filter's pills fade their opacity
          // with a CSS transition of their own, which is not part of any moment.
          recorded.animations = document
            .getAnimations()
            .map(a => (a.effect instanceof KeyframeEffect ? (a.effect.pseudoElement ?? '') : ''))
            .filter(pseudo => pseudo.startsWith('::view-transition'))
        },
        () => {
          recorded.animations = []
        },
      )
      void transition.finished.finally(() => {
        recorded.finished = true
      })
      return transition
    }
  })
})

/** The `count` transitions started since the last call, once every one has finished. */
async function finishedTransitions(page: Page, count: number): Promise<Recorded[]> {
  await expect
    .poll(() =>
      page.evaluate(
        n => window.__transitions.length === n && window.__transitions.every(t => t.finished),
        count,
      ),
    )
    .toBe(true)
  return page.evaluate(() => window.__transitions.splice(0))
}

const isDark = (page: Page) =>
  page.evaluate(() => document.documentElement.classList.contains('dark'))

const blogRows = (page: Page) => page.locator('#blog ul.divide-y > li a')

/** Opens /blog and the article of the last row, which sits below the fold. */
async function openLastArticle(page: Page) {
  await page.goto('/blog')
  const row = blogRows(page).last()
  await waitForHydration(row)
  const href = (await row.getAttribute('href'))!
  await row.click()
  await page.waitForURL(`**${href}`)
  return href
}

test('a row opens its article with the title morph', async ({ page }) => {
  await openLastArticle(page)
  const [open] = await finishedTransitions(page, 1)
  expect(open?.moment).toBe('open')
  expect(open?.animations).toContain('::view-transition-group(article-title)')
  expect(open?.animations).toContain('::view-transition-old(root)')
})

// The commit the open transition captures must hold the article body: a commit with an
// empty body shows as an empty article in the crossfade.
test('the open transition captures the article with its body', async ({ page }) => {
  await openLastArticle(page)
  const [open] = await finishedTransitions(page, 1)
  expect(open?.moment).toBe('open')
  expect(open?.firstParagraph).toBeTruthy()
})

for (const [how, leave] of [
  ['Back', (page: Page) => page.goBack()],
  ['the rail link', (page: Page) => page.getByRole('link', { name: '← blog' }).click()],
] as const) {
  test(`${how} returns the title to its row, on screen`, async ({ page }) => {
    const href = await openLastArticle(page)
    await finishedTransitions(page, 1)
    await waitForHydration(page.getByRole('link', { name: '← blog' }))

    await leave(page)
    await page.waitForURL(/\/blog$/)
    const [ret] = await finishedTransitions(page, 1)
    expect(ret?.moment).toBe('return')
    expect(ret?.animations).toContain('::view-transition-group(article-title)')
    // The stack lands at the Blog section's top; the row below the fold is brought on
    // screen before the capture, so the heading has somewhere visible to land.
    await expect(page.locator(`#blog a[href="${href}"]`)).toBeInViewport()
  })
}

test('a tag change reflows the rows and leaves the rest of the page live', async ({ page }) => {
  await page.goto('/blog')
  await waitForHydration(tagButton(page, 'vim'))
  await tagButton(page, 'vim').click()
  await expect(page).toHaveURL(/\?tag=vim$/)

  const [rows] = await finishedTransitions(page, 1)
  expect(rows?.moment).toBe('rows')
  expect(rows?.animations).toContain('::view-transition-group(match-element)')
  // The root is not captured, so the page outside the rows takes clicks; the nav is
  // captured on its own so the moving rows do not paint over it.
  expect(rows?.animations).not.toContain('::view-transition-group(root)')
  expect(rows?.animations).toContain('::view-transition-group(site-nav)')
})

test('the theme toggle wipes the new theme in', async ({ page }) => {
  await page.goto('/blog')
  const toggle = page.getByRole('button', { name: 'Toggle dark mode' })
  await waitForHydration(toggle)
  const wasDark = await isDark(page)

  await toggle.click()
  const [theme] = await finishedTransitions(page, 1)
  expect(theme?.moment).toBe('theme')
  expect(theme?.animations).toContain('::view-transition-new(root)')
  expect(await isDark(page)).toBe(!wasDark)
})

test.describe('with reduced motion', () => {
  test.use({ reducedMotion: 'reduce' })

  test('no moment runs an animation', async ({ page }) => {
    await openLastArticle(page)
    await waitForHydration(page.getByRole('link', { name: '← blog' }))
    await page.goBack()
    await page.waitForURL(/\/blog$/)
    await waitForHydration(tagButton(page, 'vim'))
    await tagButton(page, 'vim').click()
    await expect(page).toHaveURL(/\?tag=vim$/)

    const moments = await finishedTransitions(page, 3)
    expect(moments.map(t => t.moment)).toEqual(['open', 'return', 'rows'])
    for (const t of moments) expect(t.animations).toEqual([])

    // The theme swaps without a transition at all.
    const toggle = page.getByRole('button', { name: 'Toggle dark mode' })
    const wasDark = await isDark(page)
    await toggle.click()
    expect(await isDark(page)).toBe(!wasDark)
    expect(await finishedTransitions(page, 0)).toEqual([])
  })
})
