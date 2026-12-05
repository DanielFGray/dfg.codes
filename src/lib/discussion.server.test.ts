import { expect, test } from 'vitest'

// The landing page must render when the discussion database is down, so the loader
// answers null instead of throwing. Port 1 refuses at once; nothing listens there.
test('post activity is null when the database refuses connections', async () => {
  process.env.AUTH_DATABASE_URL = 'postgres://nobody@127.0.0.1:1/none'
  const { loadPostActivity } = await import('./discussion.server.js')

  await expect(loadPostActivity()).resolves.toBeNull()
})
