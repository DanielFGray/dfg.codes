import { expect, type Locator, type Page } from '@playwright/test'

// The index filter's tags are RAC toggle buttons in a toolbar labelled "filter by:". A
// button reads "#<tag>". They fold behind a "filter by tag" line that opens them.
export const tagFilter = (page: Page) => page.getByRole('toolbar', { name: 'filter by:' })
export const tagButton = (page: Page, tag: string) =>
  tagFilter(page).getByRole('button', { name: `#${tag}`, exact: true })

// Pages are prerendered, and React attaches no event handlers to a server-rendered node
// until it hydrates that node, so a press before then does nothing. React stores a
// node's props under a `__reactProps$<random>` key when it hydrates or creates the node.
// The check re-resolves the locator on each poll: hydration can replace the node, and a
// handle taken before that swap never gets the key. Call it before the first
// interaction with a server-rendered element.
export async function waitForHydration(target: Locator) {
  await expect
    .poll(
      () =>
        target.first().evaluate(el => Object.keys(el).some(key => key.startsWith('__reactProps$'))),
      { timeout: 10_000 },
    )
    .toBe(true)
}

/**
 * Presses a tag and returns once its filter change has finished, including the rows'
 * view transition. A press while that transition runs can be lost (the page hands every
 * pointer event to <html> while it captures), and the site accepts that, so the next
 * press must wait for the transition to end. This is not a test skipping a broken rule.
 *
 * It waits for the button's own pressed state to flip before it reads
 * `document.activeViewTransition`. The router writes the URL before it starts the
 * transition, so a check right after the URL changes could pass before the transition
 * even begins. The pressed state flips in the commit that runs inside the transition.
 */
export async function toggleTag(page: Page, tag: string) {
  const button = tagButton(page, tag)
  await waitForHydration(button)
  const before = page.url()
  const wasPressed = (await button.getAttribute('aria-pressed')) === 'true'
  await button.click()
  await page.waitForURL(url => url.toString() !== before)
  await expect(button).toHaveAttribute('aria-pressed', String(!wasPressed))
  await page.waitForFunction(() => document.activeViewTransition == null)
}

/** Opens the timeline's folded tag filter, when it is closed. */
export async function openTagFilter(page: Page) {
  const summary = page.locator('main summary', { hasText: 'filter by tag' })
  await waitForHydration(summary)
  const open = await summary.evaluate(
    node => node.parentElement instanceof HTMLDetailsElement && node.parentElement.open,
  )
  if (!open) await summary.click()
  await expect(tagFilter(page)).toBeVisible()
}
