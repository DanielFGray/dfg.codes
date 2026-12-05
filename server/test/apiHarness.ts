// @effect-diagnostics-next-line nodeBuiltinImport:off -- NodeHttpServer.layer takes a node:http server factory
import { createServer } from 'node:http'

import { NodeHttpServer } from '@effect/platform-node'
import { Effect, Layer, Ref } from 'effect'
import { Cookies, FetchHttpClient, HttpClient, HttpRouter, HttpServer } from 'effect/http'

import { connectedDatabaseNames, DatabaseLive } from '../db.js'
import { DiscussionServicesLive } from '../discussion/api.js'
import { DiscussionApiLive } from '../routes.js'
import { assertTestDatabaseName } from './testDatabase.js'
import { HealthLive, HealthUntraced } from '../health.js'
import { InProcessApi } from '../inProcessApi.js'

/**
 * A server on a free port of 127.0.0.1, and an `HttpClient` aimed at it. The client
 * returns a redirect as it is, so a test asserts on the 3xx itself.
 */
const TestServer = HttpServer.layerTestClient.pipe(
  Layer.provide(FetchHttpClient.layer),
  Layer.provide(
    Layer.succeed(FetchHttpClient.RequestInit)({ keepalive: false, redirect: 'manual' }),
  ),
  Layer.provideMerge(NodeHttpServer.layer(createServer, { port: 0, host: '127.0.0.1' })),
)

/** The discussion API served on `TestServer`, with paths such as `/api/session`. */
const Served = HttpRouter.serve(Layer.mergeAll(DiscussionApiLive, HealthLive), {
  disableLogger: true,
  disableListenLog: true,
}).pipe(Layer.provide(HealthUntraced), Layer.provideMerge(TestServer))

/**
 * Fails the suite unless both pools are connected to a `_test` database. The names come from
 * the pools that serve the requests, not from the URLs in the environment.
 */
const ConnectsToTestDatabase = Layer.effectDiscard(
  connectedDatabaseNames.pipe(
    Effect.flatMap(names => Effect.sync(() => names.forEach(assertTestDatabaseName))),
  ),
)

/** Both pools, refused unless they reach a `_test` database. */
export const TestDatabase = ConnectsToTestDatabase.pipe(Layer.provideMerge(DatabaseLive))

/**
 * The API served on a port, and its in-process client (`InProcessApi`), on one build of the
 * services, as the site runs them.
 */
export const TestApi = Layer.mergeAll(Served, InProcessApi.layer).pipe(
  Layer.provide(DiscussionServicesLive),
  Layer.provideMerge(TestDatabase),
)

/**
 * A session with its own cookie jar: the `Set-Cookie` of a response is sent on this
 * session's later requests, and no other session sees it.
 */
export const newSession = Effect.gen(function* () {
  const jar = yield* Ref.make<ReadonlyArray<Cookies.Cookie>>([])
  const http = (yield* HttpClient.HttpClient).pipe(HttpClient.withCookiesRef(jar))
  return http
})

/** The origin the test server listens on, such as `http://127.0.0.1:41234`. */
export const serverOrigin = HttpServer.addressFormattedWith(origin => Effect.succeed(origin))
