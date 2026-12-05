import { Effect, Schema } from 'effect'
import type { HttpApiClient } from 'effect/http-api'
import { createContext, RouterContextProvider } from 'react-router'

import type { DiscussionApi } from '#~/services/discussion-api.js'
import { TopPostsList } from '#~/services/discussion.js'

/** The discussion API's typed client. The server's is answered in its own process. */
export type DiscussionClient = HttpApiClient.ForApi<typeof DiscussionApi>

/** The load-context key under which a loader finds the discussion client. */
export const discussionApi = createContext<DiscussionClient>()

/**
 * The load context the server hands React Router for each request. A key matches only the
 * object the routes imported, and the server runs a different copy of this module than the
 * built routes do, so the server reaches this function through the build: entry.server
 * re-exports it.
 */
export function makeLoadContext(api: DiscussionClient): RouterContextProvider {
  const context = new RouterContextProvider()
  context.set(discussionApi, api)
  return context
}

/**
 * Each post's stars, comments and newest comment, ranked, encoded for loader data. Null
 * when the API cannot answer within two seconds, so the landing page still renders.
 */
export const postActivity = (
  api: DiscussionClient,
): Effect.Effect<typeof TopPostsList.Encoded | null> =>
  api.getTopPosts().pipe(
    // The router serialises loader data, which a schema class instance would not survive.
    Effect.flatMap(Schema.encodeEffect(TopPostsList)),
    Effect.timeout('2 seconds'),
    Effect.catchCause(cause =>
      Effect.as(Effect.logWarning('post activity unavailable', cause), null),
    ),
  )

/** `postActivity` for a React Router loader, which takes a promise. */
export const loadPostActivity = (api: DiscussionClient) => Effect.runPromise(postActivity(api))
