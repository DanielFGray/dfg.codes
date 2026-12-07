import { FailureBoundaryLayer } from '@danielfgray/stompbox/http/server'
import { OwnerPool, RequestSession, RequestSettings, Visitor } from '@danielfgray/stompbox/visitor'
import { Effect, Layer, Option } from 'effect'
import { HttpServerRequest, HttpServerResponse } from 'effect/http'
import { HttpApiBuilder } from 'effect/http-api'

import {
  DiscussionApi,
  DiscussionRequestContextMiddleware,
  DiscussionSessionResponse,
  DiscussionSuccess,
  FailureBoundary,
} from '../../src/services/discussion-api.js'
import { toHttpError } from '../dbErrors.js'
import {
  completeGitHubAuthorization,
  createGitHubAuthorizationRequest,
  getDiscussionSessionCookie,
  getDiscussionSessionCookieOptions,
  getGitHubOAuthStateCookie,
  getGitHubOAuthStateCookieOptions,
  isGitHubAuthConfigured,
  validateDiscussionSessionToken,
} from './auth.js'
import {
  DiscussionRequestContext,
  makeDiscussionRequestContext,
  requestSettings,
} from './request-context.js'
import { Auth } from '../services/auth.js'
import { Comments } from '../services/comments.js'
import { PostLikes } from '../services/postLikes.js'
import { Search } from '../services/search.js'
import { ProjectsCache } from '../projects/cache.js'
import { GitHubForge } from '../projects/github.js'

const getRequestOrigin = (request: HttpServerRequest.HttpServerRequest) => {
  const host = request.headers['x-forwarded-host'] ?? request.headers.host ?? 'localhost'
  const protocol = request.headers['x-forwarded-proto'] ?? 'http'
  return `${protocol}://${host}`
}

const getRequestUrl = (request: HttpServerRequest.HttpServerRequest) =>
  new URL(request.url, getRequestOrigin(request))

const DiscussionRequestContextMiddlewareLive = Layer.effect(
  DiscussionRequestContextMiddleware,
  Effect.gen(function* () {
    const owner = yield* OwnerPool

    return httpApp =>
      Effect.flatMap(HttpServerRequest.HttpServerRequest, request =>
        validateDiscussionSessionToken(request.cookies[getDiscussionSessionCookie()]).pipe(
          Effect.provideService(OwnerPool, owner),
          Effect.map(resolvedSession =>
            makeDiscussionRequestContext(
              request.headers,
              Option.map(resolvedSession, ({ session }) => session),
              Option.map(resolvedSession, ({ cookieId }) => cookieId),
            ),
          ),
          Effect.flatMap(context =>
            httpApp.pipe(
              Effect.provideService(DiscussionRequestContext, context),
              Effect.provideService(RequestSession, context.sessionCookieId),
              Effect.provideService(RequestSettings, requestSettings(context)),
            ),
          ),
        ),
      )
  }),
)

const OAuthRoutesLive = HttpApiBuilder.group(DiscussionApi, 'oauth', handlers =>
  handlers
    .handleRaw('githubAuth', ({ query }) =>
      Effect.flatMap(HttpServerRequest.HttpServerRequest, request => {
        const rootUrl = getRequestOrigin(request)

        return createGitHubAuthorizationRequest(rootUrl, query.redirect).pipe(
          Effect.flatMap(authorization =>
            Effect.flatMap(getGitHubOAuthStateCookieOptions(rootUrl), options =>
              HttpServerResponse.setCookie(
                HttpServerResponse.redirect(authorization.url.toString()),
                getGitHubOAuthStateCookie(),
                authorization.stateCookieValue,
                options,
              ),
            ).pipe(Effect.orDie),
          ),
        )
      }),
    )
    .handleRaw('githubCallback', () =>
      Effect.flatMap(HttpServerRequest.HttpServerRequest, request => {
        const rootUrl = getRequestOrigin(request)
        const url = getRequestUrl(request)

        return completeGitHubAuthorization(
          rootUrl,
          url.searchParams.get('code'),
          url.searchParams.get('state'),
          request.cookies[getGitHubOAuthStateCookie()],
        ).pipe(
          Effect.flatMap(completed =>
            Effect.all([
              getDiscussionSessionCookieOptions(rootUrl),
              getGitHubOAuthStateCookieOptions(rootUrl),
            ]).pipe(
              Effect.flatMap(([sessionOptions, stateOptions]) =>
                HttpServerResponse.setCookie(
                  HttpServerResponse.redirect(completed.redirect),
                  getDiscussionSessionCookie(),
                  completed.token,
                  sessionOptions,
                ).pipe(
                  Effect.flatMap(response =>
                    HttpServerResponse.expireCookie(
                      response,
                      getGitHubOAuthStateCookie(),
                      stateOptions,
                    ),
                  ),
                ),
              ),
              Effect.orDie,
            ),
          ),
        )
      }),
    ),
)

/** Runs a handler's queries in one transaction as the request's visitor. */
const asVisitor = <A, E, R>(effect: Effect.Effect<A, E, R>) =>
  Effect.flatMap(Effect.service(Visitor), visitor => visitor.run(effect))

const DiscussionRoutesLive = HttpApiBuilder.group(DiscussionApi, 'discussion', handlers =>
  handlers
    .handle('getSession', () =>
      Effect.gen(function* () {
        const auth = yield* Effect.service(Auth)
        const authAvailable = yield* isGitHubAuthConfigured
        const session = yield* auth.getSession

        return new DiscussionSessionResponse({
          authAvailable,
          session: Option.getOrNull(session),
        })
      }),
    )

    .handle('getCommentStats', () =>
      asVisitor(Effect.flatMap(Effect.service(Comments), comments => comments.getCommentStats)),
    )

    .handle('getThreadedComments', ({ query }) =>
      asVisitor(
        Effect.flatMap(Effect.service(Comments), comments =>
          comments.getThreadedComments(query.slug),
        ),
      ),
    )

    .handle('createComment', ({ payload }) =>
      asVisitor(
        Effect.flatMap(Effect.service(Comments), comments => comments.createComment(payload)),
      ),
    )

    .handle('deleteComment', ({ params }) =>
      asVisitor(
        Effect.flatMap(Effect.service(Comments), comments =>
          comments
            .deleteComment(params.commentId)
            .pipe(Effect.as(new DiscussionSuccess({ success: true }))),
        ),
      ),
    )

    .handle('getTopPosts', () =>
      asVisitor(Effect.flatMap(Effect.service(Comments), comments => comments.getTopPosts)),
    )

    .handle('getLikes', ({ query }) =>
      asVisitor(Effect.flatMap(Effect.service(PostLikes), likes => likes.getLikes(query.slug))),
    )

    .handle('sendLike', ({ payload }) =>
      asVisitor(Effect.flatMap(Effect.service(PostLikes), likes => likes.sendLike(payload))),
    )

    .handle('search', ({ query }) =>
      asVisitor(Effect.flatMap(Effect.service(Search), search => search.find(query.q))),
    )

    .handle('getProjects', () =>
      Effect.flatMap(Effect.service(ProjectsCache), projects => projects.get).pipe(
        Effect.catchTag('ForgeError', error =>
          Effect.as(Effect.logWarning('project list unavailable', error), null),
        ),
      ),
    )

    .handle('signOut', () =>
      Effect.flatMap(HttpServerRequest.HttpServerRequest, request =>
        Effect.service(Auth).pipe(
          Effect.flatMap(auth =>
            auth.signOut.pipe(
              Effect.flatMap(() => getDiscussionSessionCookieOptions(getRequestOrigin(request))),
              Effect.flatMap(options =>
                HttpServerResponse.expireCookie(
                  HttpServerResponse.jsonUnsafe({ success: true as const }),
                  getDiscussionSessionCookie(),
                  options,
                ),
              ),
              Effect.orDie,
            ),
          ),
        ),
      ),
    ),
)

/**
 * The services the route handlers read, with the forge the projects come from. The entry
 * points provide this layer, and the pools (`DatabaseLive`), `GitHubConfiguration` and
 * `GitHubHttpClient` under it, to the served router. One
 * build makes each layer once, so every service shares the same two pools.
 */
export const DiscussionServicesLive = Layer.mergeAll(
  Auth.layer,
  Comments.layer,
  PostLikes.layer,
  ProjectsCache.layer,
  Search.layer,
).pipe(Layer.provideMerge(GitHubForge))

/** The discussion API. It requires `DiscussionServicesLive`: `serve` provides it. */
export const ApiLive = HttpApiBuilder.layer(DiscussionApi).pipe(
  Layer.provide(DiscussionRoutesLive),
  Layer.provide(OAuthRoutesLive),
  Layer.provide(DiscussionRequestContextMiddlewareLive),
  Layer.provide(FailureBoundaryLayer.make(FailureBoundary, toHttpError)),
)
