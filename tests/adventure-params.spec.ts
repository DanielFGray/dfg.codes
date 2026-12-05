import { expect, test, type Page } from '@playwright/test'

import { waitForHydration } from './helpers'

const path = '/blog/adventure-test'

async function pick(page: Page, name: string) {
  const button = page.getByRole('button', { name, exact: true }).first()
  await waitForHydration(button)
  await button.click()
  await expect(page).toHaveURL(new RegExp(`[?&]server=${name}(&|$)`))
}

test('a nondefault deep link selects its choice and keeps other params', async ({ page }) => {
  await page.goto(`${path}?server=elysia&utm=x`)
  const elysia = page.getByRole('button', { name: 'elysia', exact: true }).first()
  await expect(elysia).toHaveAttribute('aria-pressed', 'true')

  await pick(page, 'effect')
  expect(new URL(page.url()).searchParams.get('utm')).toBe('x')
})

test('a pick replaces the history entry, and Back/Forward restore choices', async ({ page }) => {
  await page.goto(`${path}?server=elysia`)
  await pick(page, 'effect')

  await page.goto(`${path}?server=express`)
  const button = (name: string) => page.getByRole('button', { name, exact: true }).first()
  await expect(button('express')).toHaveAttribute('aria-pressed', 'true')

  await page.goBack()
  await expect(page).toHaveURL(/server=effect/)
  await expect(button('effect')).toHaveAttribute('aria-pressed', 'true')
  await page.goForward()
  await expect(button('express')).toHaveAttribute('aria-pressed', 'true')
})

// A choice joins the phone dock once the article's own picker for it scrolls out of
// view, and leaves it again above that point.
test('a choice docks once its picker scrolls past', async ({ browser }) => {
  const context = await browser.newContext({
    viewport: { width: 375, height: 800 },
    hasTouch: true,
  })
  const page = await context.newPage()
  await page.goto(path)
  const inline = page.getByRole('button', { name: 'express', exact: true }).first()
  await waitForHydration(inline)
  const docked = page.getByRole('button', { name: /server$/ })
  await expect(docked).toHaveCount(0)

  await page
    .getByRole('heading', { name: 'Adding a route with parameters' })
    .scrollIntoViewIfNeeded()
  await expect(docked).toBeVisible()
  await expect(page.getByRole('button', { name: /adapter$/ })).toHaveCount(0)

  await docked.click()
  await page.getByRole('option', { name: 'elysia' }).click()
  await expect(page).toHaveURL(/[?&]server=elysia(&|$)/)
  await expect(docked).toContainText('elysia')

  await page.evaluate(() => window.scrollTo(0, 0))
  await expect(docked).toHaveCount(0)
  await context.close()
})
