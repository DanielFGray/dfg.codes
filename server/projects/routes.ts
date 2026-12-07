import { Effect, Layer, Schema, Stream } from 'effect'
import { Sse } from 'effect/encoding'
import { HttpRouter, HttpServerRequest, HttpServerResponse } from 'effect/http'

import { ProjectList } from '../../src/services/projects.js'
import { ProjectsCache } from './cache.js'
import { Forge } from './forge.js'

const encodeList = Schema.encodeEffect(Schema.fromJsonString(ProjectList))

/** The SSE event that carries a project list. */
export const ProjectsEvent = 'projects'

/**
 * Takes the forge's webhook deliveries. A delivery whose signature does not match the
 * shared secret gets 401. A good one gets 202 at once and asks the project cache for a
 * fetch; the payload is never read, since every event is answered with the same fetch.
 */
const WebhookLive = HttpRouter.add(
  'POST',
  '/api/forge/webhook',
  Effect.gen(function* () {
    const request = yield* HttpServerRequest.HttpServerRequest
    const body = yield* request.arrayBuffer
    const forge = yield* Forge
    if (!(yield* forge.verifyWebhook(request.headers, new Uint8Array(body)))) {
      return HttpServerResponse.empty({ status: 401 })
    }
    yield* ProjectsCache.use(projects => projects.refresh)
    return HttpServerResponse.empty({ status: 202 })
  }).pipe(
    // The body could not be read: the delivery broke off.
    Effect.catchTag('HttpServerError', () =>
      Effect.succeed(HttpServerResponse.empty({ status: 400 })),
    ),
  ),
)

/**
 * Server-Sent Events: the project list as soon as the cache has one, then each new list,
 * whole, so an open page swaps it in without asking again. A comment line every 15
 * seconds keeps proxies from closing the idle connection.
 */
const ProjectEventsLive = HttpRouter.add(
  'GET',
  '/api/projects/events',
  Effect.gen(function* () {
    const projects = yield* ProjectsCache
    const lists = projects.changes.pipe(
      Stream.mapEffect(list => encodeList(list)),
      Stream.map(data =>
        Sse.encoder.write({ _tag: 'Event', event: ProjectsEvent, id: undefined, data }),
      ),
    )
    const keepalives = Stream.tick('15 seconds').pipe(Stream.map(() => ':\n\n'))
    const encoder = new TextEncoder()
    const body = Stream.merge(lists, keepalives).pipe(Stream.map(chunk => encoder.encode(chunk)))
    return HttpServerResponse.stream(body, {
      status: 200,
      contentType: 'text/event-stream',
      headers: {
        'cache-control': 'no-cache',
        connection: 'keep-alive',
        'x-accel-buffering': 'no',
      },
    })
  }),
)

/** The project routes: the forge's webhook and the live project list. */
export const ProjectRoutesLive = Layer.mergeAll(WebhookLive, ProjectEventsLive)
