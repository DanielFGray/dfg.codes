import { expect, test } from '@playwright/test'

// The discussion API is stubbed: this covers how the home timeline shows what readers did,
// not the ranking, which the API test of /top-posts owns.
const author = {
  user_id: '00000000-0000-4000-8000-000000000003',
  username: 'linked-commenter',
  avatar_url: 'https://example.com/avatar.png',
}
const created_at = new Date().toISOString()
const latest = {
  comment_id: 41,
  user: { username: author.username, avatarUrl: author.avatar_url },
  replying_to: { username: '', avatarUrl: '' },
  slug: 'postgres-auth',
  body: 'Row level security finally clicked for me.',
  created_at,
  updated_at: created_at,
}

test.beforeEach(async ({ page }) => {
  await page.route('**/api/top-posts', route =>
    route.fulfill({
      json: [
        { slug: 'postgres-auth', comment_count: 6, total_votes: 14, latest_comment: latest },
        { slug: 'no-such-article', comment_count: 3, total_votes: 0, latest_comment: null },
        { slug: 'vim-guide', comment_count: 0, total_votes: 1, latest_comment: null },
      ],
    }),
  )
})

test('the timeline shows counts, top posts, and the newest comment', async ({ page }) => {
  await page.goto('/')

  const top = page.locator('header p', { hasText: 'top:' })
  await expect(top.getByRole('link')).toHaveText([
    'Authentication and Authorization using Postgres and Node.js',
    'Learning Vim',
  ])

  const postgresRow = page.locator('li', {
    has: page.getByRole('link', { name: 'Authentication and Authorization', exact: false }),
  })
  await expect(postgresRow).toContainText('14 stars, 6 comments')
  const vimRow = page.locator('li', { has: page.getByRole('link', { name: 'Learning Vim' }) })
  await expect(vimRow).toContainText('1 star')
  await expect(vimRow).not.toContainText('comment')
})

test("the newest comment's line opens the article at that comment", async ({ page }) => {
  await page.route('**/api/comments?*', route =>
    route.fulfill({
      json: [{ comment_id: 41, user: author, body: latest.body, created_at, children: [] }],
    }),
  )
  await page.goto('/')

  await page.getByRole('link', { name: /linked-commenter/ }).click()
  await expect(page).toHaveURL(/\/postgres-auth#comment_41$/)
  await expect(page.locator('#comment_41')).toBeInViewport()
})
