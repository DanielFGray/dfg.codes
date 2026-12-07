import { expect, layer } from '@effect/vitest'
import { ConfigProvider, Effect, Layer, Option, Queue, Ref, Schema, Stream } from 'effect'
import { Mac, SecureRandom } from 'effect/crypto'
import { Hex, Sse } from 'effect/encoding'
import { HttpClient, HttpClientRequest, HttpClientResponse } from 'effect/http'

import { GitHubConfiguration, GitHubHttpClient } from '../discussion/auth.js'
import { InProcessApi } from '../inProcessApi.js'
import { ProjectsEvent } from '../projects/routes.js'
import { newSession, TestApi } from './apiHarness.js'

// The forge's webhook and the live project list (docs/design/projects.md), against a
// stand-in GitHub whose repositories a test changes.

const Secret = 'test-webhook-secret'

const repo = (name: string) => ({
  name,
  description: `${name} does a thing`,
  topics: ['typescript'],
  html_url: `https://github.com/example/${name}`,
  homepage: null,
  fork: false,
  archived: false,
  created_at: '2024-01-02T03:04:05Z',
})

/** The repositories the stand-in GitHub lists. */
const repos = Ref.makeUnsafe([repo('first-project')])

const StandInGitHub = Layer.succeed(
  GitHubHttpClient,
  HttpClient.make(request =>
    Effect.map(Ref.get(repos), list => HttpClientResponse.fromWeb(request, Response.json(list))),
  ),
)

const LiveProjectsApi = TestApi.pipe(
  Layer.provide(
    Layer.succeed(GitHubConfiguration, { credentials: Option.none(), rootUrl: Option.none() }),
  ),
  Layer.provide(StandInGitHub),
  Layer.provide(
    ConfigProvider.layerAdd(ConfigProvider.fromUnknown({ GITHUB_WEBHOOK_SECRET: Secret }), {
      asPrimary: true,
    }),
  ),
)

/** `sha256=<hex>` of `body` under `secret`, as GitHub signs a delivery. */
const signature = (secret: string, body: Uint8Array) =>
  Effect.gen(function* () {
    const key = yield* Mac.key(Mac.hmacSha256, new TextEncoder().encode(secret))
    const tag = yield* Mac.Mac.use(mac => mac.sign(key, body))
    return `sha256=${Hex.encode(tag)}`
  }).pipe(
    Effect.provide(Mac.layerWebCrypto.pipe(Layer.provide(SecureRandom.layerWebCrypto))),
    Effect.orDie,
  )

/** Posts `body` to the webhook with `headers`; returns the status. */
const deliver = (body: Uint8Array, headers: Record<string, string>) =>
  Effect.gen(function* () {
    const http = yield* newSession
    const response = yield* http.execute(
      HttpClientRequest.post('/api/forge/webhook').pipe(
        HttpClientRequest.setHeaders({ 'x-github-event': 'repository', ...headers }),
        HttpClientRequest.bodyUint8Array(body, 'application/json'),
      ),
    )
    return response.status
  })

/** The project names in a `projects` event. */
const NamesEvent = Schema.fromJsonString(Schema.Array(Schema.Struct({ name: Schema.String })))

const payload = new TextEncoder().encode('{"action":"created"}')

layer(LiveProjectsApi, { excludeTestServices: true })('forge webhook', it => {
  it.effect('a delivery without the shared secret’s signature is refused', () =>
    Effect.gen(function* () {
      expect(yield* deliver(payload, {})).toBe(401)
      expect(yield* deliver(payload, { 'x-hub-signature-256': 'sha256=zz' })).toBe(401)
      const forged = yield* signature('another-secret', payload)
      expect(yield* deliver(payload, { 'x-hub-signature-256': forged })).toBe(401)
      // A signature of another body does not pass for this one.
      const other = yield* signature(Secret, new TextEncoder().encode('{}'))
      expect(yield* deliver(payload, { 'x-hub-signature-256': other })).toBe(401)
    }),
  )

  it.effect('a signed delivery sends the new project list to an open page', () =>
    Effect.gen(function* () {
      const api = yield* InProcessApi
      yield* api.getProjects()

      // An open page: the stream's events, as they come.
      const http = yield* newSession
      const response = yield* http.get('/api/projects/events')
      expect(response.headers['content-type']).toContain('text/event-stream')
      const lists = yield* Queue.unbounded<ReadonlyArray<string>>()
      yield* response.stream.pipe(
        Stream.decodeText,
        Stream.pipeThroughChannel(Sse.decode()),
        Stream.filter(event => event.event === ProjectsEvent),
        Stream.mapEffect(event => Schema.decodeEffect(NamesEvent)(event.data)),
        Stream.runForEach(projects =>
          Queue.offer(
            lists,
            projects.map(project => project.name),
          ),
        ),
        Effect.forkScoped,
      )
      const next = Queue.take(lists).pipe(Effect.timeout('10 seconds'))

      // The page first gets the list the cache holds.
      expect(yield* next).toEqual(['first-project'])

      yield* Ref.set(repos, [repo('first-project'), repo('new-project')])
      const signed = yield* signature(Secret, payload)
      expect(yield* deliver(payload, { 'x-hub-signature-256': signed })).toBe(202)

      expect(yield* next).toEqual(['first-project', 'new-project'])

      // A delivery that changes nothing sends nothing: the next event is the next change.
      expect(yield* deliver(payload, { 'x-hub-signature-256': signed })).toBe(202)
      yield* Ref.set(repos, [repo('first-project'), repo('new-project'), repo('third-project')])
      expect(yield* deliver(payload, { 'x-hub-signature-256': signed })).toBe(202)
      expect(yield* next).toEqual(['first-project', 'new-project', 'third-project'])
      expect((yield* api.getProjects())?.map(project => project.name)).toEqual([
        'first-project',
        'new-project',
        'third-project',
      ])
    }).pipe(Effect.scoped),
  )
})
