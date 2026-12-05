import { Context, Effect, Layer } from 'effect'
import {
  HttpClient,
  HttpClientRequest,
  HttpClientResponse,
  HttpRouter,
  HttpServer,
} from 'effect/http'

import { DatabaseLive } from './db.js'
import { DiscussionServicesLive } from './discussion/api.js'
import { GitHubConfiguration } from './discussion/auth.js'
import { DiscussionApiLive } from './routes.js'

/** What the API's handlers read: the discussion services, their database, and OAuth config. */
type ApiServices =
  | Layer.Success<typeof DiscussionServicesLive>
  | Layer.Success<typeof DatabaseLive>
  | GitHubConfiguration

/**
 * Where an in-process client addresses its requests. Nothing dials it; a `Request` needs
 * an absolute URL. It is https because a cookie jar sends a `Secure` cookie only to an
 * https URL.
 */
export const InProcessOrigin = 'https://api.internal'

/**
 * The discussion API, answered in this process: an `HttpClient` that calls the API's own
 * web handler instead of dialing a socket. A page loader runs its calls through it, so a
 * request still takes the real path: encoding, the request context, the visitor-role
 * switch that row-level security reads, and error decoding.
 *
 * It requires what the API requires. The handler takes those services from the context
 * this layer is built in, so the loader and the handler share one set of pools.
 */
export const InProcessApi = Layer.effectContext(
  Effect.gen(function* () {
    // toWebHandler builds the handler in its own runtime; handing it this context keeps
    // the handler on the caller's services instead of building a second set.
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
    return Context.make(HttpClient.HttpClient, loopbackClient(web.handler))
  }),
)

/** An `HttpClient` that answers each request with `handler`: no socket, no fetch. */
const loopbackClient = (handler: (request: Request) => Promise<Response>) =>
  HttpClient.make(request =>
    Effect.gen(function* () {
      const webRequest = yield* HttpClientRequest.toWeb(request)
      const response = yield* Effect.promise(() => handler(webRequest))
      return HttpClientResponse.fromWeb(request, response)
    }).pipe(Effect.orDie),
  )
