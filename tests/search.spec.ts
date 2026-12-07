import { expect, test, type Page } from '@playwright/test'

import { waitForHydration } from './helpers'

// Search is the ?q= filter of the timeline (docs/design/search.md): the nav box writes
// it once typing pauses, on whatever timeline view is open.
const postTitle = 'Authentication and Authorization using Postgres and Node.js'
const rows = (page: Page) => page.locator('#timeline')
const nav = (page: Page) => page.getByRole('navigation', { name: 'Site' })
const box = (page: Page) => nav(page).getByRole('searchbox', { name: 'Search posts and projects' })

/** Presses the nav's magnifier, which opens the box: a closed box has no width. */
async function openBox(page: Page) {
  const magnifier = nav(page).getByRole('search').locator('label')
  await waitForHydration(box(page))
  await expect(box(page)).toBeHidden()
  await magnifier.click()
  await expect(box(page)).toBeFocused()
  await expect(box(page)).toBeVisible()
}

test.describe('search', () => {
  test('typing in the nav box filters the view without pressing Enter', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 })
    await page.goto('/blog?tag=postgresql')
    await openBox(page)

    await box(page).pressSequentially('postgr')
    await expect(page).toHaveURL(/\/blog\?tag=postgresql&q=postgr$/)
    await expect(rows(page).getByRole('link', { name: postTitle })).toBeVisible()
    await expect(page.getByText('matching “postgr”')).toBeVisible()

    // Later queries replace the first, so one Back leaves the search.
    await box(page).pressSequentially('es')
    await expect(page).toHaveURL(/q=postgres$/)
    await page.goBack()
    await expect(page).toHaveURL(/\/blog\?tag=postgresql$/)
    await expect(box(page)).toHaveValue('')

    // An empty box closes when it loses focus; one holding a query stays open.
    await box(page).blur()
    await expect(box(page)).toBeHidden()
    await page.goto('/blog?q=postgres')
    await expect(box(page)).toBeVisible()
  })

  test('a typo still finds the post, and a query matching nothing says so', async ({ page }) => {
    await page.goto('/?q=postrges')
    await expect(rows(page).getByRole('link', { name: postTitle })).toBeVisible()
    await page.goto('/?q=zzxqv')
    await expect(page.getByText('Nothing matches “zzxqv”.')).toBeVisible()
  })

  test('from a page outside the timeline the box opens Home', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 })
    await page.goto('/about')
    await openBox(page)
    await box(page).fill('postgres')
    await expect(page).toHaveURL(/\/\?q=postgres$/)
    await expect(rows(page).getByRole('link', { name: postTitle })).toBeVisible()
  })

  test('on a phone the magnifier opens the box under the nav', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 800 })
    await page.goto('/')
    await openBox(page)
    await page.keyboard.type('postgres')
    await expect(page).toHaveURL(/\/\?q=postgres$/)
    await expect(rows(page).getByRole('link', { name: postTitle })).toBeVisible()
  })

  test('the old search page answers 301 to Home with the query', async ({ request }) => {
    const response = await request.get('/search?q=postgres', { maxRedirects: 0 })
    expect(response.status()).toBe(301)
    expect(response.headers().location).toBe('/?q=postgres')
  })
})
