import { expect, test, type Page } from '@playwright/test'

// Home folds each run of projects between two posts into one row (docs/design/timeline.md).
// The project stream is a stand-in that pushes two projects with no post between them.

const project = (name: string, createdAt: string) => ({
  name,
  description: null,
  liveUrl: null,
  repoUrl: `https://github.com/example/${name}`,
  tags: ['run-test'],
  createdAt,
})
const pushed = [
  project('run-newer', '2017-03-02T00:00:00Z'),
  project('run-older', '2017-03-01T00:00:00Z'),
]

const pushProjects = (page: Page) =>
  page.route('**/api/projects/events', route =>
    route.fulfill({
      status: 200,
      contentType: 'text/event-stream',
      body: `event: projects\ndata: ${JSON.stringify(pushed)}\n\n`,
    }),
  )

const projectLink = (page: Page, name: string) =>
  page.locator('#timeline').getByRole('link', { name, exact: true })

test('Home folds a run of projects into one row that opens in place', async ({ page }) => {
  await pushProjects(page)
  await page.goto('/')

  const run = page.locator('#timeline details').filter({ hasText: 'run-newer, run-older' })
  await expect(run.locator('summary')).toContainText('Mar 1 – Mar 2')
  await expect(run.locator('summary')).toContainText('2 projects')
  await expect(projectLink(page, 'run-newer')).toBeHidden()

  await run.locator('summary').click()
  // The rows fade and drop into place as the run opens (page-motion.css).
  expect(
    await page.evaluate(() =>
      document
        .getAnimations()
        .some(a => a instanceof CSSAnimation && a.animationName === 'run-row-in'),
    ),
  ).toBe(true)
  await expect(projectLink(page, 'run-newer')).toBeVisible()
  await expect(projectLink(page, 'run-older')).toBeVisible()
  await expect(run.getByText('run-newer, run-older')).toBeHidden()
})

test('a tag filter on Home shows the projects it matches unfolded', async ({ page }) => {
  await pushProjects(page)
  await page.goto('/?tag=run-test')
  await expect(projectLink(page, 'run-newer')).toBeVisible()
  await expect(page.locator('#timeline details')).toHaveCount(0)
})
