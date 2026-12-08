import { expect, test } from '@playwright/test'

import { openTagFilter, tagButton, tagFilter, toggleTag, waitForHydration } from './helpers'

// The index filter is a RAC ToggleButtonGroup in multiple selection mode: a tag toggles
// its membership in the ?tag= search params, the article list ANDs the selected tags, and
// tags that would match no article are disabled (covered in article-tag-markup.spec.ts).

test('selecting and clearing tags updates ?tag= and the filtered list', async ({ page }) => {
  await page.goto('/blog')
  await openTagFilter(page)
  const cards = page.locator('#timeline ol > li')
  const unfiltered = await cards.count()

  // One tag narrows the list and is marked pressed. aria-pressed only flips in
  // the commit that also applies the filter, so reading the card count after it is
  // stable.
  await toggleTag(page, 'vim')
  await expect(page).toHaveURL(/\/blog\?tag=vim$/)
  await expect(tagButton(page, 'vim')).toHaveAttribute('aria-pressed', 'true')
  const withVim = await cards.count()
  expect(withVim).toBeLessThan(unfiltered)

  // A second tag ANDs into the intersection.
  await toggleTag(page, 'unfinished')
  await expect(page).toHaveURL(/tag=unfinished/)
  await expect(tagButton(page, 'unfinished')).toHaveAttribute('aria-pressed', 'true')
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
  await openTagFilter(page)
  const button = tagButton(page, 'vim')
  await waitForHydration(button)

  await button.focus()
  await page.keyboard.press('Space')
  await expect(page).toHaveURL(/\/blog\?tag=vim$/)
  await expect(button).toHaveAttribute('aria-pressed', 'true')

  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/\/blog$/)
  await expect(button).toHaveAttribute('aria-pressed', 'false')
})

test('an empty intersection leaves the filter usable', async ({ page }) => {
  await page.goto('/blog?tag=vim&tag=nonexistent-tag-xyz')
  const cards = page.locator('#timeline ol > li')

  // The selection matches no article: nothing may be disabled, or the user could
  // not undo the very selection that emptied the list.
  await expect(tagFilter(page).getByRole('button', { disabled: true })).toHaveCount(0)
  await expect(tagFilter(page).getByRole('button', { disabled: false })).not.toHaveCount(0)
  await expect(cards).toHaveCount(0)

  // Deselecting the real tag answers immediately, though the list stays empty
  // while the unknown tag (which has no button in the filter) remains in the URL.
  await toggleTag(page, 'vim')
  await expect(page).toHaveURL(/tag=nonexistent-tag-xyz$/)
  await expect(cards).toHaveCount(0)

  // The filter is still live: selecting a real tag updates the URL and the list.
  await toggleTag(page, 'react')
  await expect(page).toHaveURL(/tag=react/)
  await expect(cards).toHaveCount(0)
})

test('Projects offers the project tags, and a tag keeps the projects that carry it', async ({
  page,
}) => {
  await page.goto('/projects')
  await openTagFilter(page)
  const rows = page.locator('#timeline ol > li')
  const all = await rows.count()
  const first = tagFilter(page).getByRole('button').first()
  await waitForHydration(first)
  const tag = ((await first.textContent()) ?? '').replace(/^#/, '')

  await toggleTag(page, tag)
  await expect(page).toHaveURL(new RegExp(`/projects\\?tag=${tag}$`))
  const kept = await rows.count()
  expect(kept).toBeGreaterThan(0)
  expect(kept).toBeLessThanOrEqual(all)
  // Every row left links the tag.
  await expect(
    rows.filter({ hasNot: page.getByRole('link', { name: tag, exact: true }) }),
  ).toHaveCount(0)
})
