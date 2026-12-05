import { Effect, Exit, Layer, ManagedRuntime, Schema } from 'effect'
import { HttpApiClient } from 'effect/http-api'

import { DatabaseLive } from '../../server/db.js'
import { DiscussionServicesLive } from '../../server/discussion/api.js'
import { GitHubConfiguration } from '../../server/discussion/auth.js'
import { InProcessApi, InProcessOrigin } from '../../server/inProcessApi.js'
import { DiscussionApi } from '#~/services/discussion-api.js'
import { TopPostsList } from '#~/services/discussion.js'

// One runtime for the page server process: the discussion services and their pools are
// built once and shared by every loader. The same module runs under Vite in dev and in the
// built server, so loaders reach the API the same way in both.
const runtime = ManagedRuntime.make(
  InProcessApi.pipe(
    Layer.provideMerge(DiscussionServicesLive),
    Layer.provideMerge(GitHubConfiguration.layer),
    Layer.provideMerge(DatabaseLive),
  ),
)

// Vite re-imports this module on an edit; close the old pools instead of leaking them.
import.meta.hot?.dispose(() => runtime.dispose())

/**
 * Each post's stars, comments and newest comment, ranked, encoded for loader data. Null
 * when the discussion database cannot answer in time, so the landing page still renders.
 */
export async function loadPostActivity(): Promise<typeof TopPostsList.Encoded | null> {
  const exit = await runtime.runPromiseExit(
    HttpApiClient.make(DiscussionApi, { baseUrl: InProcessOrigin }).pipe(
      Effect.flatMap(client => client.getTopPosts()),
      // The router serialises loader data, which a schema class instance would not survive.
      Effect.flatMap(Schema.encodeEffect(TopPostsList)),
      Effect.timeout('2 seconds'),
    ),
  )
  if (Exit.isSuccess(exit)) return exit.value
  // runPromiseExit also carries a failure to build the runtime, such as an unreachable
  // database, so this one branch covers every way the activity can be missing.
  await Effect.runPromise(Effect.logWarning('post activity unavailable', exit.cause))
  return null
}
