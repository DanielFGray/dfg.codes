import {
  Config,
  Context,
  DateTime,
  Duration,
  Effect,
  Layer,
  Option,
  Redacted,
  Schema,
} from 'effect'
import { Digest, SecureRandom } from 'effect/crypto'
import { FetchHttpClient, HttpClient, HttpClientRequest, HttpClientResponse } from 'effect/http'

import { AuthSession, AuthUser } from '../../src/services/discussion.js'
import { InvalidRedirect, OAuthFailed } from '../../src/services/discussion-errors.js'
import { sql } from 'kysely'

import { ownerQuery } from '../db.js'
import { GitHubTokenPayload, GitHubUserPayload } from './github-oauth-payload.js'

class GitHubOAuthState extends Schema.Class<GitHubOAuthState, { readonly brand: unique symbol }>(
  'GitHubOAuthState',
)({
  redirect: Schema.String,
  state: Schema.String,
}) {}

type GitHubUser = {
  readonly avatar_url: string | null
  readonly id: string
  readonly login: string
}

type ValidatedSession = {
  readonly cookieId: string
  readonly session: AuthSession
}

const sessionCookieName = 'discussion_session'
const oauthStateCookieName = 'discussion_github_oauth'
const sessionTtl = Duration.days(30)
const oauthStateTtl = Duration.minutes(10)

/** The Clock-backed instant `ttl` from now, as the platform `Date` that cookies and SQL take. */
const deadline = (ttl: Duration.Duration) =>
  DateTime.now.pipe(Effect.map(now => DateTime.toDateUtc(DateTime.addDuration(now, ttl))))

const base64UrlEncode = (value: string) => Buffer.from(value, 'utf8').toString('base64url')

const base64UrlDecode = (value: string) => Buffer.from(value, 'base64url').toString('utf8')

const hashSecret = (value: string) =>
  Digest.Digest.use(digest =>
    digest.digestHex(Digest.sha256, new TextEncoder().encode(value)),
  ).pipe(Effect.provide(Digest.layerWebCrypto))

const randomHex = (bytes: number) =>
  Buffer.from(SecureRandom.randomBytesUnsafe(bytes)).toString('hex')

const isSecureCookieOrigin = (rootUrl: string) => {
  try {
    return new URL(rootUrl).protocol === 'https:'
  } catch {
    return false
  }
}

const normalizeRedirect = (value: string | null | undefined) => {
  if (!value) {
    return '/'
  }

  if (!value.startsWith('/') || value.startsWith('//')) {
    return
  }

  return value
}

export class GitHubConfiguration extends Context.Service<
  GitHubConfiguration,
  {
    readonly credentials: Option.Option<{
      readonly clientId: string
      readonly clientSecret: Redacted.Redacted<string>
    }>
    readonly rootUrl: Option.Option<string>
  }
>()('dfg.codes/auth/GitHubConfiguration', {
  make: Effect.gen(function* () {
    return {
      credentials: yield* Config.all({
        clientId: Config.String('GITHUB_CLIENT_ID'),
        clientSecret: Config.Redacted('GITHUB_CLIENT_SECRET'),
      }).pipe(Config.option),
      rootUrl: yield* Config.String('VITE_ROOT_URL').pipe(Config.option),
    }
  }),
}) {
  static readonly layer = Layer.effect(this, this.make)
}

/**
 * The HTTP client that reaches GitHub: the OAuth code exchange, the user lookup and the
 * project list. The site provides `fetch`; a test provides a stand-in for GitHub.
 */
export class GitHubHttpClient extends Context.Service<GitHubHttpClient, HttpClient.HttpClient>()(
  'dfg.codes/auth/GitHubHttpClient',
  { make: Effect.service(HttpClient.HttpClient) },
) {
  static readonly layer = Layer.effect(this, this.make).pipe(Layer.provide(FetchHttpClient.layer))
}

const requireGitHubConfiguration = Effect.gen(function* () {
  const { credentials } = yield* GitHubConfiguration
  return yield* Effect.fromOption(
    credentials,
    () => new OAuthFailed({ message: 'GitHub OAuth is not configured' }),
  ).pipe(
    Effect.map(({ clientId, clientSecret }) => ({
      clientId,
      clientSecret: Redacted.value(clientSecret),
    })),
  )
})

/**
 * Answers `OAuthFailed` with `message`, which is fixed text. What went wrong is logged, not
 * sent: a GitHub or driver message can name tokens and internals.
 */
const oauthFailed = (message: string) => (cause: unknown) =>
  Effect.logWarning(message, cause).pipe(Effect.andThen(Effect.fail(new OAuthFailed({ message }))))

const executeGitHubRequest = <E, R>(
  request: Effect.Effect<HttpClientRequest.HttpClientRequest, E, R>,
  failureMessage: string,
) =>
  Effect.all([request, Effect.service(GitHubHttpClient)]).pipe(
    Effect.flatMap(([req, client]) => client.execute(req)),
    Effect.catch(oauthFailed(failureMessage)),
  )

const readGitHubPayload = <A>(
  response: HttpClientResponse.HttpClientResponse,
  schema: Schema.Decoder<A, never>,
  failureMessage: string,
) =>
  response.json.pipe(
    Effect.flatMap(value => Schema.decodeEffect(schema)(value)),
    Effect.catch(oauthFailed(failureMessage)),
  )

const OAuthStateJson = Schema.fromJsonString(GitHubOAuthState)

const encodeOAuthState = (state: GitHubOAuthState) =>
  base64UrlEncode(Schema.encodeSync(OAuthStateJson)(state))

/** A missing or undecodable cookie is `None`: the callback reports it as a failed OAuth state. */
const decodeOAuthState = (cookieValue: string | undefined) =>
  cookieValue === undefined || cookieValue === ''
    ? Option.none<GitHubOAuthState>()
    : Schema.decodeOption(OAuthStateJson)(base64UrlDecode(cookieValue))

const toAuthSession = (user: {
  readonly avatar_url: string | null
  readonly user_id: string
  readonly username: string
}): AuthSession =>
  new AuthSession({
    user: new AuthUser({
      avatar_url: user.avatar_url ?? '',
      user_id: user.user_id,
      username: user.username,
    }),
  })

const parseSessionToken = (token: string | undefined) => {
  if (!token) {
    return
  }

  const [cookieId, secret, ...rest] = token.split('.')

  if (!cookieId || !secret || rest.length > 0) {
    return
  }

  return { cookieId, secret }
}

const normalizeGitHubUsername = (login: string) => {
  const sanitized = login
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '')

  if (sanitized.length >= 3) {
    return sanitized.slice(0, 32)
  }

  return `github-${sanitized || 'user'}`.slice(0, 32)
}

/** Finds or creates the GitHub account's user and starts a session; returns the session token. */
const signInGitHubUser = Effect.fnUntraced(function* (githubUser: GitHubUser) {
  const cookieId = randomHex(24)
  const secret = randomHex(32)
  const secretHash = yield* hashSecret(secret)
  const expiresAt = yield* deadline(sessionTtl)
  const user = yield* ownerQuery.withTransaction(
    Effect.gen(function* () {
      const linked = yield* ownerQuery.one(SessionUser, db =>
        db
          .selectFrom(
            sql<LinkedUser>`hidden.link_or_register_github(${githubUser.id}, ${normalizeGitHubUsername(githubUser.login)}, ${githubUser.avatar_url})`.as(
              'u',
            ),
          )
          .select(['u.id as user_id', 'u.username', 'u.avatar_url']),
      )
      yield* ownerQuery.exec(db =>
        db.insertInto('hidden.sessions').values({
          cookie_id: cookieId,
          secret_hash: secretHash,
          user_id: linked.user_id,
          expires_at: expiresAt,
        }),
      )
      return linked
    }),
  )

  return { session: toAuthSession(user), token: `${cookieId}.${secret}` }
})

/** The `auth.users` row that `hidden.link_or_register_github` returns. */
type LinkedUser = { id: string; username: string; avatar_url: string | null }

/** A session's user, as the owner's pool reads it from the identity tables. */
const SessionUser = Schema.Struct({
  avatar_url: Schema.NullOr(Schema.String),
  user_id: Schema.String,
  username: Schema.String,
})

const exchangeGitHubCode = Effect.fnUntraced(function* (rootUrl: string, code: string) {
  const { clientId, clientSecret } = yield* requireGitHubConfiguration
  const response = yield* executeGitHubRequest(
    HttpClientRequest.post('https://github.com/login/oauth/access_token').pipe(
      HttpClientRequest.setHeaders({
        Accept: 'application/json',
        'User-Agent': 'dfg.codes',
      }),
      HttpClientRequest.bodyJson({
        client_id: clientId,
        client_secret: clientSecret,
        code,
        redirect_uri: new URL('/api/auth/github/callback', rootUrl).toString(),
      }),
    ),
    'GitHub token exchange failed',
  )

  const payload = yield* readGitHubPayload(
    response,
    GitHubTokenPayload,
    'GitHub token response was invalid',
  )

  if (response.status < 200 || response.status >= 300 || typeof payload.access_token !== 'string') {
    yield* Effect.logWarning(
      'GitHub token exchange refused',
      payload.error,
      payload.error_description,
    )
    return yield* new OAuthFailed({ message: 'GitHub token exchange failed' })
  }

  return payload.access_token
})

const fetchGitHubUser = Effect.fnUntraced(function* (accessToken: string) {
  const response = yield* executeGitHubRequest(
    Effect.succeed(
      HttpClientRequest.get('https://api.github.com/user').pipe(
        HttpClientRequest.setHeaders({
          Accept: 'application/vnd.github+json',
          Authorization: `Bearer ${accessToken}`,
          'User-Agent': 'dfg.codes',
        }),
      ),
    ),
    'GitHub user lookup failed',
  )

  const payload = yield* readGitHubPayload(
    response,
    GitHubUserPayload,
    'GitHub user payload was invalid',
  )

  if (
    response.status < 200 ||
    response.status >= 300 ||
    typeof payload.id !== 'number' ||
    typeof payload.login !== 'string'
  ) {
    yield* Effect.logWarning('GitHub user lookup refused', payload.message)
    return yield* new OAuthFailed({ message: 'GitHub user lookup failed' })
  }

  return {
    avatar_url: typeof payload.avatar_url === 'string' ? payload.avatar_url : null,
    id: String(payload.id),
    login: payload.login,
  } satisfies GitHubUser
})

export const isGitHubAuthConfigured = Effect.gen(function* () {
  const { credentials } = yield* GitHubConfiguration
  return Option.isSome(credentials)
})

export const getDiscussionSessionCookie = () => sessionCookieName

export const getDiscussionSessionCookieOptions = (rootUrl: string) =>
  deadline(sessionTtl).pipe(
    Effect.map(expires => ({
      expires,
      httpOnly: true,
      path: '/',
      sameSite: 'lax' as const,
      secure: isSecureCookieOrigin(rootUrl),
    })),
  )

export const getGitHubOAuthStateCookie = () => oauthStateCookieName

export const getGitHubOAuthStateCookieOptions = (rootUrl: string) =>
  deadline(oauthStateTtl).pipe(
    Effect.map(expires => ({
      expires,
      httpOnly: true,
      path: '/api/auth/github',
      sameSite: 'lax' as const,
      secure: isSecureCookieOrigin(rootUrl),
    })),
  )

export const createGitHubAuthorizationRequest = Effect.fnUntraced(function* (
  rootUrl: string,
  redirectTo: string | null | undefined,
) {
  const { clientId } = yield* requireGitHubConfiguration
  const redirect = normalizeRedirect(redirectTo)

  if (!redirect) {
    return yield* new InvalidRedirect({
      message: 'The OAuth redirect target must stay on this site',
    })
  }

  const state = randomHex(16)
  const url = new URL('https://github.com/login/oauth/authorize')
  url.searchParams.set('client_id', clientId)
  url.searchParams.set('redirect_uri', new URL('/api/auth/github/callback', rootUrl).toString())
  url.searchParams.set('scope', 'read:user')
  url.searchParams.set('state', state)

  return {
    stateCookieValue: encodeOAuthState(new GitHubOAuthState({ redirect, state })),
    url,
  }
})

export const createConfiguredGitHubAuthorizationUrl = Effect.fnUntraced(function* (
  redirectTo: string,
) {
  const { rootUrl } = yield* GitHubConfiguration

  if (Option.isNone(rootUrl)) {
    return yield* new OAuthFailed({ message: 'GitHub OAuth is not configured' })
  }

  return yield* createGitHubAuthorizationRequest(rootUrl.value, redirectTo).pipe(
    Effect.map(({ url }) => url),
  )
})

export const completeGitHubAuthorization = Effect.fnUntraced(function* (
  rootUrl: string,
  code: string | null,
  state: string | null,
  stateCookieValue: string | undefined,
) {
  if (!code || !state) {
    return yield* new OAuthFailed({ message: 'GitHub did not return a complete callback payload' })
  }

  const decodedState = decodeOAuthState(stateCookieValue)

  if (Option.isNone(decodedState) || decodedState.value.state !== state) {
    return yield* new OAuthFailed({ message: 'The GitHub OAuth state was missing or invalid' })
  }

  const accessToken = yield* exchangeGitHubCode(rootUrl, code)
  const githubUser = yield* fetchGitHubUser(accessToken)
  const { session, token } = yield* signInGitHubUser(githubUser)

  return {
    redirect: decodedState.value.redirect,
    session,
    token,
  }
})

export const validateDiscussionSessionToken = Effect.fnUntraced(function* (
  token: string | undefined,
) {
  const parsed = parseSessionToken(token)

  if (!parsed) {
    return Option.none<ValidatedSession>()
  }

  const secretHash = yield* hashSecret(parsed.secret)
  // The stored value is a SHA-256 of a random secret, so comparing hashes leaks nothing usable.
  const user = yield* ownerQuery.maybe(SessionUser, db =>
    db
      .selectFrom('hidden.sessions as s')
      .innerJoin('auth.users as u', 'u.id', 's.user_id')
      .select(['u.id as user_id', 'u.username', 'u.avatar_url'])
      .where('s.cookie_id', '=', parsed.cookieId)
      .where('s.secret_hash', '=', secretHash)
      .where('s.expires_at', '>', sql<Date>`now()`),
  )

  return Option.map(user, (found): ValidatedSession => ({
    cookieId: parsed.cookieId,
    session: toAuthSession(found),
  }))
})

export const deleteDiscussionSession = (cookieId: string) =>
  ownerQuery.exec(db => db.deleteFrom('hidden.sessions').where('cookie_id', '=', cookieId))
