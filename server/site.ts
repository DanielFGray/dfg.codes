import {
  NodeFileSystem,
  NodeHttpPlatform,
  NodeHttpServer,
  NodePath,
  NodeRuntime,
} from '@effect/platform-node'
// @effect-diagnostics-next-line nodeBuiltinImport:off -- NodeHttpServer.layerConfig takes a node:http server factory
import { createServer } from 'node:http'
import { createRequestHandler, type RequestHandler, type ServerBuild } from 'react-router'
import {
  Config,
  Context,
  Effect,
  type FileSystem,
  Layer,
  Logger,
  Option,
  type Path,
  Schema,
} from 'effect'
import {
  Etag,
  type HttpPlatform,
  HttpRouter,
  HttpServerRequest,
  HttpServerResponse,
} from 'effect/http'

import type * as EntryServer from '#~/entry.server.js'
import { DatabaseLive } from './db.js'
import { DiscussionServicesLive } from './discussion/api.js'
import { GitHubConfiguration, GitHubHttpClient } from './discussion/auth.js'
import { HealthLive, HealthUntraced } from './health.js'
import { InProcessApi } from './inProcessApi.js'
import { CrossOriginHeadersLive, DiscussionApiLive } from './routes.js'
import { OtlpLive } from './tracing.js'
import { SearchIndexLive } from './search/searchIndex.js'

/** The server build could not be loaded, or the request handler it wraps failed. */
export class ServerError extends Schema.TaggedError<
  ServerError,
  { readonly brand: unique symbol }
>()('ServerError', { cause: Schema.Unknown }) {}

/** A server build, ready to answer page requests. */
export type Pages = {
  readonly render: RequestHandler
  readonly makeLoadContext: (typeof EntryServer)['makeLoadContext']
}

/**
 * Where the site's pages come from. Production reads the files `react-router build` wrote;
 * development asks Vite, which compiles on request and pushes edits to the browser.
 */
export class Frontend extends Context.Service<
  Frontend,
  {
    /** Answers a request for a client file, or none when the request is for a page. */
    readonly asset: (
      request: HttpServerRequest.HttpServerRequest,
    ) => Effect.Effect<Option.Option<HttpServerResponse.HttpServerResponse>, ServerError>
    /** The build that renders pages. Development loads it again for each request. */
    readonly pages: Effect.Effect<Pages, ServerError>
  }
>()('dfg.codes/site/Frontend') {}

/**
 * Wraps a server build in React Router's request handler. Fails when the build's
 * entry.server does not export `makeLoadContext`, since no loader could reach the API.
 */
export const pagesOf = (build: ServerBuild, mode: string): Effect.Effect<Pages, ServerError> => {
  // The entry module's type in the build is React Router's, which knows only its own exports.
  const { makeLoadContext } = build.entry.module as Partial<
    Pick<typeof EntryServer, 'makeLoadContext'>
  >
  return typeof makeLoadContext === 'function'
    ? Effect.succeed({ render: createRequestHandler(build, mode), makeLoadContext })
    : Effect.fail(new ServerError({ cause: 'entry.server does not export makeLoadContext' }))
}

/**
 * Runs the site: the discussion API, the pages, and `/healthz`, in one process on one set of
 * database pools. A page loader calls the API through the in-process client in its load
 * context, so it takes the same pools as a browser's `/api` request. `host` is where the
 * server listens when HOST is unset.
 */
export const runSite = <E>(
  frontend: Layer.Layer<Frontend, E, FileSystem.FileSystem | Path.Path | HttpPlatform.HttpPlatform>,
  defaults: { readonly host: string },
) => {
  const app = Layer.mergeAll(DiscussionApiLive, PagesLive).pipe(
    Layer.provide(CrossOriginHeadersLive),
  )

  // One build of the services serves the site and fills the search index, so the index and
  // the Projects page share one project cache.
  const site = Layer.mergeAll(
    HttpRouter.serve(Layer.mergeAll(app, HealthLive)),
    SearchIndexLive,
  ).pipe(
    Layer.provide(frontend),
    Layer.provide(InProcessApi.layer),
    Layer.provide(DiscussionServicesLive),
    Layer.provide(DatabaseLive),
    Layer.provide(Layer.mergeAll(GitHubConfiguration.layer, GitHubHttpClient.layer)),
    Layer.provideMerge(OtlpLive),
    Layer.provide(HealthUntraced),
  )

  const platform = Layer.mergeAll(
    Logger.layer([Logger.consolePretty()]),
    NodeFileSystem.layer,
    NodeHttpPlatform.layer,
    NodePath.layer,
    Etag.layer,
    NodeHttpServer.layerConfig(
      createServer,
      Config.all({
        host: Config.withDefault(Config.String('HOST'), defaults.host),
        port: Config.withDefault(Config.Port('PORT'), 3000),
      }),
    ),
  )

  NodeRuntime.runMain(Layer.launch(site).pipe(Effect.provide(platform)))
}

/** Every request the API does not take: a client file, or else a rendered page. */
const PagesLive = HttpRouter.add(
  '*',
  '*',
  Effect.gen(function* () {
    const request = yield* HttpServerRequest.HttpServerRequest
    const frontend = yield* Frontend
    const asset = yield* frontend.asset(request)
    if (Option.isSome(asset)) return asset.value

    const pages = yield* frontend.pages
    const api = yield* InProcessApi
    const webRequest = yield* HttpServerRequest.toWeb(request)
    const webResponse = yield* Effect.tryPromise({
      try: () => pages.render(webRequest, pages.makeLoadContext(api)),
      catch: cause => new ServerError({ cause }),
    })
    return HttpServerResponse.fromWeb(webResponse)
  }),
)
