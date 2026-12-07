import { expect, test } from '@playwright/test'

import { waitForHydration } from './helpers'

const postTitle = 'Authentication and Authorization using Postgres and Node.js'
const results = (page: import('@playwright/test').Page) => page.locator('#search ol')

test.describe('search', () => {
  test('the nav box opens the search page with the posts that match', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 })
    await page.goto('/blog')
    const nav = page.getByRole('navigation', { name: 'Site' })
    await waitForHydration(nav.getByRole('link').first())

    await nav.getByRole('searchbox', { name: 'Search posts and projects' }).fill('postgres')
    await page.keyboard.press('Enter')

    await expect(page).toHaveURL(/\/search\?q=postgres$/)
    await expect(results(page).getByRole('link', { name: postTitle })).toBeVisible()
    // The page's own box holds the query, and the nav leaves its box out.
    await expect(page.locator('#search').getByRole('searchbox')).toHaveValue('postgres')
    await expect(nav.getByRole('searchbox')).toHaveCount(0)
  })

  test('a typo still finds the post, and a query matching nothing says so', async ({ page }) => {
    await page.goto('/search?q=postrges')
    await expect(results(page).getByRole('link', { name: postTitle })).toBeVisible()

    const box = page.locator('#search').getByRole('searchbox')
    await waitForHydration(box)
    await box.fill('zzxqv')
    await page.keyboard.press('Enter')
    await expect(page.getByText('Nothing matches “zzxqv”.')).toBeVisible()
  })

  test('on a phone the nav links to the search page, which takes the typing', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 800 })
    await page.goto('/')
    const nav = page.getByRole('navigation', { name: 'Site' })
    await waitForHydration(nav.getByRole('link').first())

    await nav.getByRole('link', { name: 'Search' }).click()
    await expect(page).toHaveURL(/\/search$/)
    await expect(page.locator('#search').getByRole('searchbox')).toBeFocused()
  })
})
