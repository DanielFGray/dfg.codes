import { Config, Effect, Layer, Option, Redacted, Result, Schema } from 'effect'
import { Mac, SecureRandom } from 'effect/crypto'
import { Hex } from 'effect/encoding'
import { type Headers, HttpClientRequest } from 'effect/http'

import { Project } from '../../src/services/projects.js'
import { GitHubHttpClient } from '../discussion/auth.js'
import { Forge, ForgeError } from './forge.js'

const GitHubUser = 'DanielFGray'

/** GitHub's largest page. A page shorter than this is the last one. */
const PageSize = 100

/** A GitHub repository as the REST API lists it: the fields the site reads. */
const Repo = Schema.Struct({
  name: Schema.String,
  description: Schema.NullOr(Schema.String),
  topics: Schema.Array(Schema.String),
  html_url: Schema.String,
  homepage: Schema.NullOr(Schema.String),
  fork: Schema.Boolean,
  archived: Schema.Boolean,
  created_at: Schema.DateTimeUtcFromString,
})

/** The REST endpoint works without a token, but a token raises the rate limit. */
const baseHeaders = (token: Option.Option<Redacted.Redacted>) => ({
  Accept: 'application/vnd.github+json',
  'User-Agent': 'dfg.codes',
  ...Option.match(token, {
    onNone: () => ({}),
    onSome: value => ({ Authorization: `Bearer ${Redacted.value(value)}` }),
  }),
})

/**
 * The forge on GitHub: the owner's public repositories from the REST API, and webhook
 * deliveries signed with `GITHUB_WEBHOOK_SECRET`, the secret of the GitHub App that sends
 * them. Without that secret every delivery is refused. `GITHUB_TOKEN`, when set, raises
 * the REST rate limit.
 */
export const GitHubForge = Layer.effect(
  Forge,
  Effect.gen(function* () {
    const token = yield* Config.Redacted('GITHUB_TOKEN').pipe(Config.option)
    const secret = yield* Config.Redacted('GITHUB_WEBHOOK_SECRET').pipe(Config.option)
    const http = yield* GitHubHttpClient
    const mac = yield* Mac.Mac
    // An empty value, as `.env` writes an unset one, is no secret.
    const shared = Option.filter(secret, value => Redacted.value(value) !== '')
    const key = Option.isSome(shared)
      ? Option.some(
          yield* Mac.key(
            Mac.hmacSha256,
            new TextEncoder().encode(Redacted.value(shared.value)),
          ).pipe(Effect.orDie),
        )
      : Option.none()

    const fetchPage = (page: number) =>
      Effect.gen(function* () {
        const response = yield* http
          .execute(
            HttpClientRequest.get(
              `https://api.github.com/users/${GitHubUser}/repos?type=public&per_page=${PageSize}&page=${page}`,
            ).pipe(HttpClientRequest.setHeaders(baseHeaders(token))),
          )
          .pipe(Effect.catch(toForgeError('GitHub REST fetch failed')))
        yield* readStatus(response)
        const json = yield* response.json.pipe(
          Effect.catch(toForgeError('GitHub REST body failed')),
        )
        return yield* Schema.decodeUnknownEffect(Schema.Array(Repo))(json).pipe(
          Effect.catch(toForgeError('GitHub REST decode failed')),
        )
      })

    const projects = Effect.gen(function* () {
      const repos: (typeof Repo.Type)[] = []
      for (let page = 1; ; page++) {
        const batch = yield* fetchPage(page)
        repos.push(...batch)
        if (batch.length < PageSize) break
      }
      return repos
        .filter(repo => !repo.fork && !repo.archived)
        .map(
          repo =>
            new Project({
              name: repo.name,
              description: repo.description,
              liveUrl: liveUrlOf(repo.homepage),
              repoUrl: repo.html_url,
              tags: repo.topics,
              createdAt: repo.created_at,
            }),
        )
    }).pipe(Effect.withSpan('GitHubForge.projects'))

    const verifyWebhook = (headers: Headers.Headers, body: Uint8Array) =>
      Effect.gen(function* () {
        const tag = signatureTag(headers)
        if (Option.isNone(key) || Option.isNone(tag)) return false
        return yield* mac.verify(key.value, tag.value, body)
      }).pipe(
        Effect.catch(error =>
          Effect.as(Effect.logWarning('webhook signature check failed', error), false),
        ),
      )

    return { projects, verifyWebhook }
  }),
).pipe(Layer.provide(Mac.layerWebCrypto.pipe(Layer.provide(SecureRandom.layerWebCrypto))))

/**
 * A repository's homepage as a link, or null. GitHub keeps the field as the owner typed it:
 * empty once cleared, and sometimes with no scheme (`example.vercel.app`), which a page would
 * resolve as a path on this site. GitHub's own page links such a value with https, and so
 * does this. Only an http or https address becomes a link.
 */
const liveUrlOf = (homepage: string | null): string | null => {
  const typed = homepage?.trim() ?? ''
  if (typed === '') return null
  const address = /^[a-z][a-z\d+.-]*:/iu.test(typed) ? typed : `https://${typed}`
  const url = URL.parse(address)
  return url !== null && (url.protocol === 'https:' || url.protocol === 'http:') ? url.href : null
}

/** GitHub signs a delivery's body with HMAC-SHA256 and sends `sha256=<hex>` in this header. */
const SignatureHeader = 'x-hub-signature-256'
const SignaturePrefix = 'sha256='

/** The tag GitHub sent, or none when the header is missing or is not `sha256=` and hex. */
const signatureTag = (headers: Headers.Headers): Option.Option<Uint8Array> => {
  const header = headers[SignatureHeader]
  if (header === undefined || !header.startsWith(SignaturePrefix)) return Option.none()
  return Result.getSuccess(Hex.decode(header.slice(SignaturePrefix.length)))
}

/** Fail with a clean `ForgeError`, logging the real cause it came from. */
const toForgeError = (message: string) => (cause: unknown) =>
  Effect.logWarning(message, cause).pipe(Effect.andThen(Effect.fail(new ForgeError({ message }))))

const failed = (message: string) => Effect.fail(new ForgeError({ message }))

const readStatus = (response: { readonly status: number }) =>
  response.status === 200 ? Effect.void : failed(`GitHub responded ${response.status}`)
