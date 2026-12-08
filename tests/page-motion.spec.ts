import { expect, test, type Page } from '@playwright/test'

import { openTagFilter, tagButton, waitForHydration } from './helpers'

// The page motion (src/components/page-motion.ts): each moment starts a view transition
// whose animations come from page-motion.css. A recorder wraps startViewTransition and
// lists, for each transition, the moment on <html> and the view-transition pseudo-elements
// that run an animation once they exist (`ready`), with the keyframes each runs, and
// whether the tag pills take part (a pill's view-transition-name). Under reduced motion that list must be
// empty. It also keeps the first prose paragraph as the DOM holds it when the update
// callback is done (`updateCallbackDone`): the browser captures the new view from that DOM.

type Recorded = {
  moment: string | null
  animations: string[] | null
  keyframes: string[] | null
  pillsMove: boolean | null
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
        keyframes: null,
        pillsMove: null,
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
          const running = document
            .getAnimations()
            .filter(
              a =>
                a.effect instanceof KeyframeEffect &&
                (a.effect.pseudoElement ?? '').startsWith('::view-transition'),
            )
          recorded.animations = running.map(a => (a.effect as KeyframeEffect).pseudoElement ?? '')
          recorded.keyframes = running.map(a => (a instanceof CSSAnimation ? a.animationName : ''))
          const pill = document.querySelector('.page-motion-pill')
          recorded.pillsMove = pill !== null && getComputedStyle(pill).viewTransitionName !== 'none'
        },
        () => {
          recorded.animations = []
          recorded.keyframes = []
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

/** The title link of the Blog page's last row; the title is each row's first link. */
const lastRowTitle = (page: Page) =>
  page.locator('#timeline ol > li').last().getByRole('link').first()

/** Opens /blog and the article of the last row, which sits below the fold. */
async function openLastArticle(page: Page) {
  await page.goto('/blog')
  const row = lastRowTitle(page)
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
    // Back restores the scroll; the rail link lands at the top, and the row below the fold
    // is brought on screen before the capture, so the heading has somewhere visible to land.
    await expect(page.locator(`#timeline a[href="${href}"]`)).toBeInViewport()
  })
}

test('a timeline post opens its article with the title morph', async ({ page }) => {
  await page.goto('/')
  const row = page.locator('main a[href^="/blog/"]').first()
  await waitForHydration(row)
  const href = (await row.getAttribute('href'))!
  await row.click()
  await page.waitForURL(`**${href}`)
  const [open] = await finishedTransitions(page, 1)
  expect(open?.moment).toBe('open')
  expect(open?.animations).toContain('::view-transition-group(article-title)')
})

test('About slides in from the right, and the page after it from the left', async ({ page }) => {
  const nav = page.getByRole('navigation', { name: 'Site' })
  await page.goto('/blog')
  await waitForHydration(nav.getByRole('link', { name: 'About' }))
  await nav.getByRole('link', { name: 'About' }).click()
  await page.waitForURL(/\/about$/)
  await expect(page.getByRole('heading', { level: 1, name: 'About' })).toBeVisible()
  const [toAbout] = await finishedTransitions(page, 1)
  expect(toAbout?.moment).toBe('slide-left')
  expect(toAbout?.keyframes).toEqual(
    expect.arrayContaining(['page-slide-to-left', 'page-slide-from-right']),
  )
  expect(toAbout?.animations).not.toContain('::view-transition-group(match-element)')

  await nav.getByRole('link', { name: 'Home' }).click()
  await page.waitForURL(/\/$/)
  const [fromAbout] = await finishedTransitions(page, 1)
  expect(fromAbout?.moment).toBe('slide-right')
  expect(fromAbout?.keyframes).toEqual(
    expect.arrayContaining(['page-slide-to-right', 'page-slide-from-left']),
  )
})

test('a nav link between two timeline views slides the rows and pills they share', async ({
  page,
}) => {
  await page.goto('/')
  // An open filter stays open across the views, so its pills are on both sides.
  await openTagFilter(page)
  const blog = page.getByRole('navigation', { name: 'Site' }).getByRole('link', { name: 'Blog' })
  await waitForHydration(blog)
  await blog.click()
  await page.waitForURL(/\/blog$/)

  const [rows] = await finishedTransitions(page, 1)
  expect(rows?.moment).toBe('views')
  expect(rows?.pillsMove).toBe(true)
  // A group animates only for a row on both sides: the posts stayed the same elements.
  expect(rows?.animations).toContain('::view-transition-group(match-element)')
  expect(rows?.animations).not.toContain('::view-transition-group(root)')
  await expect(page.locator('#timeline a[href^="/blog/"]').first()).toBeVisible()
})

test('Back from a page to a filtered blog does not run the rows moment', async ({ page }) => {
  await page.goto('/blog')
  await openTagFilter(page)
  await tagButton(page, 'vim').click()
  await expect(page).toHaveURL(/\?tag=vim$/)
  await finishedTransitions(page, 1)

  const about = page.getByRole('navigation', { name: 'Site' }).getByRole('link', { name: 'About' })
  await waitForHydration(about)
  await about.click()
  await page.waitForURL(/\/about$/)
  expect((await finishedTransitions(page, 1))[0]?.moment).toBe('slide-left')

  await page.goBack()
  await page.waitForURL(/\/blog\?tag=vim$/)
  const replayed = await finishedTransitions(page, 1)
  expect(replayed[0]?.moment, JSON.stringify(replayed[0])).toBe('slide-right')
  expect(replayed[0]?.animations).not.toContain('::view-transition-new(match-element)')

  await page.goto('/blog')
  await openTagFilter(page)
  await tagButton(page, 'vim').click()
  await expect(page).toHaveURL(/\?tag=vim$/)
  await finishedTransitions(page, 1)
  await tagButton(page, 'vim').click()
  await expect(page).toHaveURL(/\/blog$/)
  await finishedTransitions(page, 1)

  await page.goBack()
  await page.waitForURL(/\/blog\?tag=vim$/)
  const tagBack = await finishedTransitions(page, 1)
  expect(tagBack[0]?.moment).toBe('rows')
  expect(tagBack[0]?.animations).toContain('::view-transition-new(match-element)')
})

test('a tag change reflows the rows and leaves the rest of the page live', async ({ page }) => {
  await page.goto('/blog')
  await openTagFilter(page)
  await tagButton(page, 'vim').click()
  await expect(page).toHaveURL(/\?tag=vim$/)

  const [rows] = await finishedTransitions(page, 1)
  expect(rows?.moment).toBe('rows')
  expect(rows?.animations).toContain('::view-transition-group(match-element)')
  // The root is not captured, so the page outside the rows takes clicks; the nav is
  // captured on its own so the moving rows do not paint over it.
  expect(rows?.animations).not.toContain('::view-transition-group(root)')
  expect(rows?.animations).toContain('::view-transition-group(site-nav)')
  // The pills are not captured either, so the next tag press lands.
  expect(rows?.pillsMove).toBe(false)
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

  // A transition with no animation would still capture the page and swallow clicks, so
  // under reduced motion no moment starts one.
  test('no moment starts a transition', async ({ page }) => {
    await openLastArticle(page)
    await waitForHydration(page.getByRole('link', { name: '← blog' }))
    await page.goBack()
    await page.waitForURL(/\/blog$/)
    await openTagFilter(page)
    await tagButton(page, 'vim').click()
    await expect(page).toHaveURL(/\?tag=vim$/)
    await expect(tagButton(page, 'vim')).toHaveAttribute('aria-pressed', 'true')

    const toggle = page.getByRole('button', { name: 'Toggle dark mode' })
    const wasDark = await isDark(page)
    await toggle.click()
    expect(await isDark(page)).toBe(!wasDark)
    expect(await finishedTransitions(page, 0)).toEqual([])

    // Leaving an article by the rail: the back link, then a tag link.
    await openLastArticle(page)
    const back = page.getByRole('link', { name: '← blog' })
    await waitForHydration(back)
    await back.click()
    await page.waitForURL(/\/blog$/)
    await openLastArticle(page)
    const railTag = page.locator('header a[href^="/blog?tag="]').first()
    await waitForHydration(railTag)
    await railTag.click()
    await page.waitForURL(/\/blog\?tag=/)
    expect(await finishedTransitions(page, 0)).toEqual([])
  })
})
