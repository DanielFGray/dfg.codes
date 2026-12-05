import { Effect } from 'effect'
import { HttpClient, HttpClientResponse } from 'effect/http'
import { HttpApiClient } from 'effect/http-api'
import { expect, test } from 'vitest'

import { DiscussionApi } from '#~/services/discussion-api.js'
import { loadPostActivity } from './discussion.server.js'

// The landing page must render when the discussion API is down, so the loader answers null
// instead of throwing.
test('post activity is null when the API fails', async () => {
  const unavailable = HttpClient.make(request =>
    Effect.succeed(HttpClientResponse.fromWeb(request, new Response(null, { status: 503 }))),
  )
  const api = await Effect.runPromise(
    HttpApiClient.make(DiscussionApi, { baseUrl: 'https://api.internal' }).pipe(
      Effect.provideService(HttpClient.HttpClient, unavailable),
    ),
  )

  await expect(loadPostActivity(api)).resolves.toBeNull()
})
