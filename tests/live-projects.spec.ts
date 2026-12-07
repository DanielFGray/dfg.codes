import { expect, test } from '@playwright/test'

// An open timeline listens on /api/projects/events (docs/design/projects.md). Here the
// stream is a stand-in that sends one list holding one project the site does not have.

const pushed = {
  name: 'pushed-project',
  description: 'a project the server pushed',
  liveUrl: null,
  repoUrl: 'https://github.com/example/pushed-project',
  tags: ['typescript'],
  createdAt: '2024-01-02T03:04:05.000Z',
}

test('a project list the server pushes replaces the one an open page shows', async ({ page }) => {
  await page.route('**/api/projects/events', route =>
    route.fulfill({
      status: 200,
      contentType: 'text/event-stream',
      body: `event: projects\ndata: ${JSON.stringify([pushed])}\n\n`,
    }),
  )
  await page.goto('/projects')

  const rows = page.locator('#timeline ol > li')
  await expect(rows).toHaveCount(1)
  await expect(rows.getByText('pushed-project')).toBeVisible()
})
