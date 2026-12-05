import { Context, Effect, Layer } from 'effect'
import {
  HttpClient,
  HttpClientRequest,
  HttpClientResponse,
  HttpRouter,
  HttpServer,
} from 'effect/http'
import { HttpApiClient } from 'effect/http-api'

import type { DiscussionClient } from '#~/lib/discussion.server.js'
import { DiscussionApi } from '#~/services/discussion-api.js'
import type { DatabaseLive } from './db.js'
import type { DiscussionServicesLive } from './discussion/api.js'
import type { GitHubConfiguration, GitHubHttpClient } from './discussion/auth.js'
import { DiscussionApiLive } from './routes.js'

/** What the API's handlers read: the discussion services, their database, and GitHub OAuth. */
type ApiServices =
  | Layer.Success<typeof DiscussionServicesLive>
  | Layer.Success<typeof DatabaseLive>
  | GitHubConfiguration
  | GitHubHttpClient

/**
 * Where the in-process client addresses its requests. Nothing dials it; a `Request` needs an
 * absolute URL. It is https because a cookie jar sends a `Secure` cookie only to an https URL.
 */
const InProcessOrigin = 'https://api.internal'

/**
 * The discussion API's typed client, answered in this process: its calls go to the API's own
 * web handler instead of a socket. A page loader's call still takes the real path: encoding,
 * the request context, the visitor-role switch that row-level security reads, and error
 * decoding.
 *
 * The handler takes its services from the context this layer is built in, so the server's
 * `/api` routes and the page loaders share one set of database pools.
 */
export class InProcessApi extends Context.Service<InProcessApi, DiscussionClient>()(
  'dfg.codes/inProcessApi',
) {
  static readonly layer = Layer.effect(
    this,
    Effect.gen(function* () {
      // toWebHandler builds the handler in its own runtime; handing it this context keeps the
      // handler on the caller's services instead of building a second set.
      const context = yield* Effect.context<ApiServices>()
      const web = HttpRouter.toWebHandler(
        DiscussionApiLive.pipe(
          // Merged, not only provided: a route's per-request requirements are met only by
          // services the handler layer outputs.
          Layer.provideMerge(Layer.succeedContext(context)),
          Layer.provide(HttpServer.layerServices),
        ),
        { disableLogger: true },
      )
      yield* Effect.addFinalizer(() => Effect.promise(() => web.dispose()))
      return yield* HttpApiClient.make(DiscussionApi, { baseUrl: InProcessOrigin }).pipe(
        Effect.provideService(HttpClient.HttpClient, loopbackClient(web.handler)),
      )
    }),
  )
}

/** An `HttpClient` that answers each request with `handler`: no socket, no fetch. */
const loopbackClient = (handler: (request: Request) => Promise<Response>) =>
  HttpClient.make(request =>
    Effect.gen(function* () {
      const webRequest = yield* HttpClientRequest.toWeb(request)
      const response = yield* Effect.promise(() => handler(webRequest))
      return HttpClientResponse.fromWeb(request, response)
    }).pipe(Effect.orDie),
  )
