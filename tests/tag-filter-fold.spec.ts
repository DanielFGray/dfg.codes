import { expect, test, type Page } from '@playwright/test'
import { tagButton, tagFilter, waitForHydration } from './helpers.js'

// Every timeline view folds its tags behind one line (docs/design/timeline.md).

const toggle = (page: Page) => page.locator('main summary', { hasText: 'filter by tag' })

for (const path of ['/', '/blog', '/projects']) {
  test(`${path} folds its tags behind one line that opens them in place`, async ({ page }) => {
    await page.goto(path)
    await expect(toggle(page)).toBeVisible()
    await expect(tagFilter(page)).toBeHidden()

    await toggle(page).click()
    await expect(tagFilter(page).getByRole('button').first()).toBeVisible()
  })
}

test("a row's tag opens Home's filter, and closed it names the tag", async ({ page }) => {
  await page.goto('/')
  const vim = page.locator('#timeline a[href="/?tag=vim"]').first()
  await waitForHydration(vim)
  await vim.click()
  await expect(page).toHaveURL(/\?tag=vim$/)
  await expect(tagButton(page, 'vim')).toHaveAttribute('aria-pressed', 'true')

  await toggle(page).click()
  await expect(tagFilter(page)).toBeHidden()
  await expect(toggle(page)).toContainText('#vim')
})

test('Home opens with the filter open when the address selects a tag', async ({ page }) => {
  await page.goto('/?tag=vim')
  await expect(tagButton(page, 'vim')).toBeVisible()
})
