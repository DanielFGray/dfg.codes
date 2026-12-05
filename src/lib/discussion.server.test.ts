import { expect, it } from '@effect/vitest'
import { Effect } from 'effect'
import { HttpClient, HttpClientResponse } from 'effect/http'
import { HttpApiClient } from 'effect/http-api'

import { DiscussionApi } from '#~/services/discussion-api.js'
import { postActivity } from './discussion.server.js'

// The landing page must render when the discussion API is down, so post activity is null
// instead of a failure.
it.effect('post activity is null when the API fails', () =>
  Effect.gen(function* () {
    const unavailable = HttpClient.make(request =>
      Effect.succeed(HttpClientResponse.fromWeb(request, new Response(null, { status: 503 }))),
    )
    const api = yield* HttpApiClient.make(DiscussionApi, {
      baseUrl: 'https://api.internal',
    }).pipe(Effect.provideService(HttpClient.HttpClient, unavailable))

    expect(yield* postActivity(api)).toBeNull()
  }),
)
