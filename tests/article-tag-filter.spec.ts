import { expect, test } from '@playwright/test'

import { tagRow, toggleTag, waitForHydration } from './helpers'

// The index filter is a RAC TagGroup in multiple selection mode: a tag toggles its
// membership in the ?tag= search params, the article list ANDs the selected tags, and
// tags that would match no article are disabled (covered in article-tag-markup.spec.ts).

test('selecting and clearing tags updates ?tag= and the filtered list', async ({ page }) => {
  await page.goto('/blog')
  const cards = page.locator('#blog ul.divide-y > li')
  const unfiltered = await cards.count()

  // One tag narrows the list and is marked selected. aria-selected only appears in
  // the commit that also applies the filter, so reading the card count after it is
  // stable.
  await toggleTag(page, 'vim')
  await expect(page).toHaveURL(/\/blog\?tag=vim$/)
  await expect(tagRow(page, 'vim')).toHaveAttribute('aria-selected', 'true')
  const withVim = await cards.count()
  expect(withVim).toBeLessThan(unfiltered)

  // A second tag ANDs into the intersection.
  await toggleTag(page, 'unfinished')
  await expect(page).toHaveURL(/tag=unfinished/)
  await expect(tagRow(page, 'unfinished')).toHaveAttribute('aria-selected', 'true')
  await expect(cards).toHaveCount(1)

  // Clearing the tags one by one walks the filter back to the unfiltered list.
  await toggleTag(page, 'unfinished')
  await expect(cards).toHaveCount(withVim)
  await toggleTag(page, 'vim')
  await expect(page).toHaveURL(/\/blog$/)
  await expect(cards).toHaveCount(unfiltered)
})

test('a tag toggles selection from the keyboard', async ({ page }) => {
  await page.goto('/blog')
  const row = tagRow(page, 'vim')
  await waitForHydration(row)

  await row.focus()
  await page.keyboard.press('Space')
  await expect(page).toHaveURL(/\/blog\?tag=vim$/)
  await expect(row).toHaveAttribute('aria-selected', 'true')

  await page.keyboard.press('Space')
  await expect(page).toHaveURL(/\/blog$/)
  await expect(row).not.toHaveAttribute('aria-selected', 'true')
})

test('an empty intersection leaves the filter usable', async ({ page }) => {
  await page.goto('/blog?tag=vim&tag=nonexistent-tag-xyz')
  const cards = page.locator('#blog ul.divide-y > li')

  // The selection matches no article: nothing may be disabled, or the user could
  // not undo the very selection that emptied the list.
  await expect(page.locator('[role="row"][aria-disabled="true"]')).toHaveCount(0)
  await expect(cards).toHaveCount(0)

  // Deselecting the real tag answers immediately, though the list stays empty
  // while the unknown tag (which has no row in the grid) remains in the URL.
  await toggleTag(page, 'vim')
  await expect(page).toHaveURL(/tag=nonexistent-tag-xyz$/)
  await expect(cards).toHaveCount(0)

  // The grid is still live: selecting a real tag updates the URL and the list.
  await toggleTag(page, 'react')
  await expect(page).toHaveURL(/tag=react/)
  await expect(cards).toHaveCount(0)
})

test('scrolling to another section keeps every selected tag in the URL', async ({ page }) => {
  await page.goto('/blog')
  const cards = page.locator('#blog ul.divide-y > li')

  // Two tag clicks are two pushes; the scroll-follow must write the search of the latest one.
  await toggleTag(page, 'vim')
  await toggleTag(page, 'unfinished')
  await expect(cards).toHaveCount(1)

  await page.evaluate(() => window.scrollBy(0, -window.innerHeight))

  await expect
    .poll(() => {
      const url = new URL(page.url())
      return [url.pathname, ...url.searchParams.getAll('tag')]
    })
    .toEqual(['/projects', 'vim', 'unfinished'])
  await expect(cards).toHaveCount(1)
})
