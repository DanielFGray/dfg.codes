import { expect, test } from '@playwright/test'

// A link to one comment arrives before the comments load, so the page has to scroll to it
// once they do. The discussion API is stubbed: the comment list's own behaviour is under
// test.
const author = {
  user_id: '00000000-0000-4000-8000-000000000003',
  username: 'linked-commenter',
  avatar_url: 'https://example.com/avatar.png',
}

test('a link to a comment opens the article at that comment', async ({ page }) => {
  await page.route('**/api/comments?*', route =>
    route.fulfill({
      json: [
        {
          comment_id: 41,
          user: author,
          body: 'Row level security finally clicked for me.',
          created_at: new Date().toISOString(),
          children: [],
        },
      ],
    }),
  )

  await page.goto('/blog/postgres-auth#comment_41')
  await expect(page.locator('#comment_41')).toBeInViewport()
})
