import { expect, layer } from '@effect/vitest'
import { Effect, Layer, Option, Redacted, Schema } from 'effect'
import { Digest, SecureRandom } from 'effect/crypto'
import { HttpClient, HttpClientRequest, HttpClientResponse } from 'effect/http'
import { sql } from 'kysely'

import { newSession, serverOrigin, TestApi } from './apiHarness.js'
import { ownerQuery } from '../db.js'
import { GitHubConfiguration, GitHubHttpClient } from '../discussion/auth.js'
import { postActivity } from '../../src/lib/discussion.server.js'
import { InProcessApi } from '../inProcessApi.js'

const randomHex = (bytes: number) =>
  Buffer.from(SecureRandom.randomBytesUnsafe(bytes)).toString('hex')

const sha256Hex = (value: string) =>
  Digest.Digest.use(digest =>
    digest.digestHex(Digest.sha256, new TextEncoder().encode(value)),
  ).pipe(Effect.provide(Digest.layerWebCrypto))

interface Reply {
  readonly status: number
  readonly headers: Record<string, string>
  readonly body: unknown
}

/** Sends one request and reads the body as JSON when it parses, else as text. */
const send = Effect.fnUntraced(function* (
  http: HttpClient.HttpClient,
  method: 'GET' | 'POST' | 'DELETE',
  path: string,
  body?: unknown,
  headers?: Record<string, string>,
) {
  const base = HttpClientRequest.make(method)(path)
  const withBody = body === undefined ? base : HttpClientRequest.bodyJsonUnsafe(body)(base)
  const request = headers ? HttpClientRequest.setHeaders(withBody, headers) : withBody
  const res = yield* http.execute(request)
  const text = yield* res.text
  const parsed = yield* Effect.try(() => JSON.parse(text) as unknown).pipe(
    Effect.orElseSucceed(() => text),
  )
  return { status: res.status, headers: res.headers, body: parsed } satisfies Reply
})

const SessionCount = Schema.Struct({ n: Schema.Finite })

const FixtureUser = Schema.Struct({ user_id: Schema.String, username: Schema.String })

/**
 * A user and a session row written straight to the test database on the owner's pool, so a
 * test can act as a signed-in user. The scope's end removes both.
 */
const createAuthenticatedFixture = Effect.gen(function* () {
  const secret = randomHex(32)
  const secretHash = yield* sha256Hex(secret)
  const cookieId = randomHex(24)

  const user = yield* Effect.acquireRelease(
    ownerQuery.withTransaction(
      Effect.gen(function* () {
        const user = yield* ownerQuery.one(FixtureUser, db =>
          db
            .insertInto('auth.users')
            .values({
              username: `itest-${randomHex(6)}`,
              avatar_url: 'https://example.com/avatar.png',
            })
            .returning(['id as user_id', 'username']),
        )
        yield* ownerQuery.exec(db =>
          db.insertInto('hidden.sessions').values({
            cookie_id: cookieId,
            secret_hash: secretHash,
            user_id: user.user_id,
            expires_at: new Date(Date.now() + 1000 * 60 * 30),
          }),
        )
        return user
      }),
    ),
    // Deleting the user removes its sessions too (on delete cascade).
    ({ user_id }) =>
      ownerQuery
        .exec(db => db.deleteFrom('auth.users').where('id', '=', user_id))
        .pipe(Effect.orDie),
  )

  return { token: `${cookieId}.${secret}`, userId: user.user_id, username: user.username }
})

const sessionHeaders = (token: string) => ({ Cookie: `discussion_session=${token}` })

/** The GitHub account the stand-in GitHub signs in. Unique per run of this file. */
const githubAccount = { id: Number.parseInt(randomHex(3), 16), login: `itest-gh-${randomHex(4)}` }

/** Answers the OAuth code exchange with a token and the user lookup with `githubAccount`. */
const StandInGitHub = Layer.succeed(
  GitHubHttpClient,
  HttpClient.make(request =>
    Effect.succeed(
      HttpClientResponse.fromWeb(
        request,
        new URL(request.url).hostname === 'github.com'
          ? Response.json({ access_token: 'test-access-token', token_type: 'bearer' })
          : Response.json({ ...githubAccount, avatar_url: null }),
      ),
    ),
  ),
)

const TestApiWithGitHubConfiguration = TestApi.pipe(
  Layer.provide(
    Layer.succeed(GitHubConfiguration, {
      credentials: Option.some({
        clientId: 'test-client-id',
        clientSecret: Redacted.make('test-client-secret'),
      }),
      rootUrl: Option.none(),
    }),
  ),
  Layer.provide(StandInGitHub),
)

// Live services: the server dates sessions by its clock and the database compares them with its
// own now(), so a test clock (which starts at 1970) would expire every new session.
layer(TestApiWithGitHubConfiguration, { excludeTestServices: true })('discussion API', it => {
  it.effect('health reports the commit when the database answers', () =>
    Effect.gen(function* () {
      const http = yield* newSession
      const reply = yield* send(http, 'GET', '/healthz')

      expect(reply.status).toBe(200)
      expect(reply.body).toEqual({
        status: 'ok',
        commit: process.env.GIT_COMMIT ?? 'unknown',
      })
    }),
  )

  it.effect('page view beacons return empty success for valid, bot, and malformed payloads', () =>
    Effect.gen(function* () {
      const http = yield* newSession
      const pageView = {
        path: '/blog',
        previous_path: '',
        time_on_page_ms: 1200,
        visit_id: '123e4567-e89b-42d3-a456-426614174000',
        referrer_host: '',
      }
      const cases = [
        { body: pageView, userAgent: 'Mozilla/5.0 Chrome/121.0.0.0 Safari/537.36' },
        { body: pageView, userAgent: 'Googlebot' },
        { body: 'not a page view', userAgent: 'Mozilla/5.0 Firefox/122.0' },
      ]

      for (const { body, userAgent } of cases) {
        const reply = yield* send(http, 'POST', '/api/page-view', body, {
          'user-agent': userAgent,
        })
        expect(reply.status).toBe(204)
        expect(reply.body).toBe('')
      }
    }),
  )

  it.effect('the session endpoint returns an anonymous session payload', () =>
    Effect.gen(function* () {
      const http = yield* newSession
      const reply = yield* send(http, 'GET', '/api/session')

      expect(reply.status).toBe(200)
      expect(reply.body).toEqual({ authAvailable: true, session: null })
    }),
  )

  it.effect("the GitHub auth redirect uses the request's origin", () =>
    Effect.gen(function* () {
      const http = yield* newSession
      const origin = yield* serverOrigin
      const reply = yield* send(http, 'GET', '/api/auth/github?redirect=%2F')

      expect(reply.status).toBe(302)

      const location = reply.headers['location']
      expect(location).toBeTruthy()
      const redirectUri = new URL(location!).searchParams.get('redirect_uri')
      expect(redirectUri).toBe(`${origin}/api/auth/github/callback`)

      const stateCookie = reply.headers['set-cookie']
      expect(stateCookie).toContain('discussion_github_oauth=')
      expect(stateCookie).toContain('Path=/api/auth/github')
      expect(stateCookie).not.toContain('Max-Age=0')
    }),
  )

  it.effect('the comment stats count a new comment under its slug', () =>
    Effect.gen(function* () {
      const http = yield* newSession
      const fixture = yield* createAuthenticatedFixture
      const slug = `itest-stats-${randomHex(6)}`

      const created = yield* send(
        http,
        'POST',
        '/api/comments',
        { slug, body: `Stats ${randomHex(6)}`, parent_id: null },
        sessionHeaders(fixture.token),
      )
      expect(created.status).toBe(201)

      const stats = yield* send(http, 'GET', '/api/comment-stats')
      expect(stats.status).toBe(200)
      expect(stats.body).toEqual({ countsBySlug: expect.objectContaining({ [slug]: 1 }) })
    }).pipe(Effect.scoped),
  )

  it.effect('likes start at the full allowance for a post with no likes', () =>
    Effect.gen(function* () {
      const http = yield* newSession
      const slug = `itest-like-empty-${randomHex(6)}`

      const reply = yield* send(http, 'GET', `/api/likes?slug=${slug}`)
      expect(reply.status).toBe(200)
      expect(reply.body).toEqual({ total: 0, available: 10, max: 10 })
    }),
  )

  it.effect('liking a post updates the likes payload for that visitor', () =>
    Effect.gen(function* () {
      const http = yield* newSession
      const slug = `itest-like-${randomHex(6)}`

      const liked = yield* send(http, 'POST', '/api/likes', {
        post: slug,
        requested_votes: 3,
      })
      expect(liked.status).toBe(200)
      expect(liked.body).toEqual({ total: 3, available: 7, max: 10 })

      const after = yield* send(http, 'GET', `/api/likes?slug=${slug}`)
      expect(after.body).toEqual({ total: 3, available: 7, max: 10 })
    }),
  )

  it.effect('each client address has its own like allowance', () =>
    Effect.gen(function* () {
      const http = yield* newSession
      const slug = `itest-like-address-${randomHex(6)}`
      const first = { 'cf-connecting-ip': '192.0.2.10' }
      const second = { 'cf-connecting-ip': '192.0.2.20' }

      yield* send(http, 'POST', '/api/likes', { post: slug, requested_votes: 4 }, first)

      const forFirst = yield* send(http, 'GET', `/api/likes?slug=${slug}`, undefined, first)
      const forSecond = yield* send(http, 'GET', `/api/likes?slug=${slug}`, undefined, second)
      expect(forFirst.body).toEqual({ total: 4, available: 6, max: 10 })
      expect(forSecond.body).toEqual({ total: 4, available: 10, max: 10 })
    }),
  )

  it.effect('top posts include a post with stars and no comments', () =>
    Effect.gen(function* () {
      const http = yield* newSession
      const slug = `itest-top-${randomHex(6)}`

      const liked = yield* send(http, 'POST', '/api/likes', { post: slug, requested_votes: 3 })
      expect(liked.status).toBe(200)

      const top = yield* send(http, 'GET', '/api/top-posts')
      expect(top.status).toBe(200)
      expect(top.body).toEqual(
        expect.arrayContaining([{ slug, comment_count: 0, total_votes: 3, latest_comment: null }]),
      )
    }),
  )

  it.effect('top posts weigh a comment as five stars and carry the newest comment', () =>
    Effect.gen(function* () {
      const http = yield* newSession
      const fixture = yield* createAuthenticatedFixture
      const discussed = `itest-top-comment-${randomHex(6)}`
      const fourStars = `itest-top-four-${randomHex(6)}`
      const sixStars = `itest-top-six-${randomHex(6)}`
      const body = `Top ${randomHex(6)}`

      const created = yield* send(
        http,
        'POST',
        '/api/comments',
        { slug: discussed, body, parent_id: null },
        sessionHeaders(fixture.token),
      )
      expect(created.status).toBe(201)
      for (const [post, votes] of [
        [fourStars, 4],
        [sixStars, 6],
      ] as const) {
        const liked = yield* send(http, 'POST', '/api/likes', { post, requested_votes: votes })
        expect(liked.status).toBe(200)
      }

      const top = yield* send(http, 'GET', '/api/top-posts')
      expect(top.status).toBe(200)
      const rows = top.body as ReadonlyArray<{ slug: string }>
      const slugs = rows.map(row => row.slug)
      // Other tests leave rows behind, so only the order of these three is checked.
      const ranked = [sixStars, discussed, fourStars].map(slug => slugs.indexOf(slug))
      expect(ranked).toEqual(ranked.toSorted((a, b) => a - b))
      expect(ranked[0]).toBeGreaterThanOrEqual(0)
      expect(rows.find(row => row.slug === discussed)).toMatchObject({
        comment_count: 1,
        total_votes: 0,
        latest_comment: { slug: discussed, body, user: { username: fixture.username } },
      })
    }).pipe(Effect.scoped),
  )

  it.effect('the home loader reads post activity through the in-process API', () =>
    Effect.gen(function* () {
      const http = yield* newSession
      const fixture = yield* createAuthenticatedFixture
      const slug = `itest-loader-${randomHex(6)}`
      const body = `Loader ${randomHex(6)}`

      const created = yield* send(
        http,
        'POST',
        '/api/comments',
        { slug, body, parent_id: null },
        sessionHeaders(fixture.token),
      )
      expect(created.status).toBe(201)

      const api = yield* InProcessApi
      const activity = yield* postActivity(api)
      expect(activity?.find(post => post.slug === slug)).toMatchObject({
        comment_count: 1,
        latest_comment: { body, user: { username: fixture.username } },
      })
    }).pipe(Effect.scoped),
  )

  it.effect('threaded comments return an empty list for a post without comments', () =>
    Effect.gen(function* () {
      const http = yield* newSession
      const reply = yield* send(http, 'GET', `/api/comments?slug=itest-empty-${randomHex(6)}`)

      expect(reply.status).toBe(200)
      expect(reply.body).toEqual([])
    }),
  )

  it.effect('unknown /api routes return the dedicated 404 response', () =>
    Effect.gen(function* () {
      const http = yield* newSession
      const reply = yield* send(http, 'GET', '/api/does-not-exist')

      expect(reply.status).toBe(404)
      expect(reply.body).toBe('Not found')
    }),
  )

  it.effect('GitHub sign-in starts a session that sign-out ends', () =>
    Effect.gen(function* () {
      const http = yield* newSession
      yield* Effect.addFinalizer(() =>
        ownerQuery
          .exec(db =>
            db
              .deleteFrom('auth.users')
              .where(
                'id',
                'in',
                db
                  .selectFrom('auth.oauth_accounts')
                  .select('user_id')
                  .where('provider', '=', 'github')
                  .where('provider_user_id', '=', String(githubAccount.id)),
              ),
          )
          .pipe(Effect.orDie),
      )

      const start = yield* send(http, 'GET', '/api/auth/github?redirect=%2Fblog')
      const state = new URL(start.headers['location'] ?? '').searchParams.get('state')
      const callback = yield* send(
        http,
        'GET',
        `/api/auth/github/callback?code=test-code&state=${state}`,
      )
      expect(callback.status).toBe(302)
      expect(callback.headers['location']).toBe('/blog')

      const signedIn = yield* send(http, 'GET', '/api/session')
      expect(signedIn.body).toMatchObject({ session: { user: { username: githubAccount.login } } })

      const signedOut = yield* send(http, 'POST', '/api/auth/signout')
      expect(signedOut.status).toBe(200)
      const sessions = yield* ownerQuery.one(SessionCount, db =>
        db
          .selectFrom('hidden.sessions as s')
          .innerJoin('auth.oauth_accounts as o', 'o.user_id', 's.user_id')
          .where('o.provider_user_id', '=', String(githubAccount.id))
          .select(sql<number>`count(*)::int`.as('n')),
      )
      expect(sessions.n).toBe(0)
    }).pipe(Effect.scoped),
  )

  it.effect('sign out succeeds without an absolute request URL', () =>
    Effect.gen(function* () {
      const http = yield* newSession
      const reply = yield* send(http, 'POST', '/api/auth/signout')

      expect(reply.status).toBe(200)
      expect(reply.body).toEqual({ success: true })
    }),
  )

  it.effect("a signed-in comment passes RLS with the session's identity", () =>
    Effect.gen(function* () {
      const http = yield* newSession
      const fixture = yield* createAuthenticatedFixture

      const reply = yield* send(
        http,
        'POST',
        '/api/comments',
        { slug: `itest-rls-${randomHex(6)}`, body: `RLS ${randomHex(6)}`, parent_id: null },
        sessionHeaders(fixture.token),
      )

      expect(reply.status).toBe(201)
      expect(reply.body).toEqual(
        expect.objectContaining({
          user: expect.objectContaining({
            user_id: fixture.userId,
            username: fixture.username,
          }),
        }),
      )
    }).pipe(Effect.scoped),
  )

  it.effect('a signed-in comment can be created, read back and deleted', () =>
    Effect.gen(function* () {
      const http = yield* newSession
      const fixture = yield* createAuthenticatedFixture
      const slug = `itest-comment-${randomHex(6)}`
      const body = `Comment ${randomHex(6)}`
      const headers = sessionHeaders(fixture.token)

      const created = yield* send(
        http,
        'POST',
        '/api/comments',
        { slug, body, parent_id: null },
        headers,
      )
      expect(created.status).toBe(201)
      const comment = created.body as { comment_id: string }

      const thread = yield* send(http, 'GET', `/api/comments?slug=${slug}`, undefined, headers)
      expect(thread.body).toEqual([
        expect.objectContaining({
          body,
          comment_id: comment.comment_id,
          children: [],
          user: expect.objectContaining({
            user_id: fixture.userId,
            username: fixture.username,
          }),
        }),
      ])

      const deleted = yield* send(
        http,
        'DELETE',
        `/api/comments/${comment.comment_id}`,
        undefined,
        headers,
      )
      expect(deleted.status).toBe(200)
      expect(deleted.body).toEqual({ success: true })

      const afterDelete = yield* send(http, 'GET', `/api/comments?slug=${slug}`, undefined, headers)
      expect(afterDelete.body).toEqual([
        expect.objectContaining({
          body: '',
          comment_id: comment.comment_id,
          children: [],
        }),
      ])
    }).pipe(Effect.scoped),
  )

  it.effect('a comment without a session is refused as Unauthorized', () =>
    Effect.gen(function* () {
      const http = yield* newSession
      const reply = yield* send(http, 'POST', '/api/comments', {
        slug: `itest-anon-${randomHex(6)}`,
        body: 'no session',
        parent_id: null,
      })

      expect(reply.status).toBe(401)
      expect(reply.body).toEqual({
        _tag: 'Unauthorized',
        message: 'A signed-in session is required',
      })
    }),
  )

  it.effect('a request that fails its schema is refused as InvalidOperation', () =>
    Effect.gen(function* () {
      const http = yield* newSession
      const reply = yield* send(http, 'POST', '/api/likes', { post: 'x' })

      expect(reply.status).toBe(400)
      expect(reply.body).toEqual(
        expect.objectContaining({ _tag: 'InvalidOperation', reason: 'invalid_input' }),
      )
    }),
  )

  it.effect('a reply to a missing comment is refused as ParentCommentNotFound', () =>
    Effect.gen(function* () {
      const http = yield* newSession
      const fixture = yield* createAuthenticatedFixture
      const reply = yield* send(
        http,
        'POST',
        '/api/comments',
        { slug: `itest-orphan-${randomHex(6)}`, body: 'orphan', parent_id: 2_000_000_000 },
        sessionHeaders(fixture.token),
      )

      expect(reply.status).toBe(404)
      expect(reply.body).toEqual({
        _tag: 'ParentCommentNotFound',
        message: 'The parent comment does not exist',
      })
    }).pipe(Effect.scoped),
  )

  it.effect('deleting a missing comment is refused as CommentNotFound', () =>
    Effect.gen(function* () {
      const http = yield* newSession
      const fixture = yield* createAuthenticatedFixture
      const reply = yield* send(
        http,
        'DELETE',
        '/api/comments/2000000000',
        undefined,
        sessionHeaders(fixture.token),
      )

      expect(reply.status).toBe(404)
      expect(reply.body).toEqual({
        _tag: 'CommentNotFound',
        message: 'The comment does not exist',
      })
    }).pipe(Effect.scoped),
  )

  it.effect('a vote count outside 0 to 10 is refused as InvalidVoteCount', () =>
    Effect.gen(function* () {
      const http = yield* newSession
      const reply = yield* send(http, 'POST', '/api/likes', {
        post: `itest-votes-${randomHex(6)}`,
        requested_votes: 11,
      })

      expect(reply.status).toBe(400)
      expect(reply.body).toEqual({
        _tag: 'InvalidVoteCount',
        message: 'Votes must stay between 0 and 10',
      })
    }),
  )

  it.effect('a refused database call that no service maps answers fixed text', () =>
    Effect.gen(function* () {
      const http = yield* newSession
      const fixture = yield* createAuthenticatedFixture
      // An empty body breaks the comments table's length check (23514), which the
      // answer table words without the database's own message.
      const reply = yield* send(
        http,
        'POST',
        '/api/comments',
        { slug: `itest-check-${randomHex(6)}`, body: '', parent_id: null },
        sessionHeaders(fixture.token),
      )

      expect(reply.status).toBe(400)
      expect(reply.body).toEqual({
        _tag: 'InvalidOperation',
        message: 'Some values are not valid.',
        reason: 'invalid_input',
        issues: [],
      })
    }).pipe(Effect.scoped),
  )
})
