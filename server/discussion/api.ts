import { FailureBoundaryLayer } from "@danielfgray/stompbox/http/server";
import { Effect, Layer, Option } from "effect";
import { HttpServerRequest, HttpServerResponse } from "effect/http";
import { HttpApiBuilder } from "effect/http-api";
import { SqlClient } from "effect/sql/SqlClient";

import {
  DiscussionApi,
  DiscussionRequestContextMiddleware,
  DiscussionSessionResponse,
  DiscussionSuccess,
  FailureBoundary,
} from "../../src/services/discussion-api.js";
import { toHttpError } from "../dbErrors.js";
import {
  completeGitHubAuthorization,
  createGitHubAuthorizationRequest,
  getDiscussionSessionCookie,
  getDiscussionSessionCookieOptions,
  getGitHubOAuthStateCookie,
  getGitHubOAuthStateCookieOptions,
  isGitHubAuthConfigured,
  validateDiscussionSessionToken,
} from "./auth.js";
import { DiscussionRequestContext, makeDiscussionRequestContext } from "./request-context.js";
import { Auth } from "../services/auth.js";
import { Comments } from "../services/comments.js";
import { PostLikes } from "../services/postLikes.js";

const getRequestOrigin = (request: HttpServerRequest.HttpServerRequest) => {
  const host = request.headers["x-forwarded-host"] ?? request.headers.host ?? "localhost";
  const protocol = request.headers["x-forwarded-proto"] ?? "http";
  return `${protocol}://${host}`;
};

const getRequestUrl = (request: HttpServerRequest.HttpServerRequest) =>
  new URL(request.url, getRequestOrigin(request));

const DiscussionRequestContextMiddlewareLive = Layer.effect(
  DiscussionRequestContextMiddleware,
  Effect.gen(function* () {
    const client = yield* Effect.service(SqlClient);

    return (httpApp) =>
      Effect.flatMap(HttpServerRequest.HttpServerRequest, (request) =>
        httpApp.pipe(
          Effect.provideServiceEffect(
            DiscussionRequestContext,
            validateDiscussionSessionToken(request.cookies[getDiscussionSessionCookie()]).pipe(
              Effect.provideService(SqlClient, client),
              Effect.map((resolvedSession) =>
                makeDiscussionRequestContext(
                  request.headers,
                  Option.map(resolvedSession, ({ session }) => session),
                  Option.map(resolvedSession, ({ cookieId }) => cookieId),
                ),
              ),
            ),
          ),
        ),
      );
  }),
);

const OAuthRoutesLive = HttpApiBuilder.group(DiscussionApi, "oauth", (handlers) =>
  handlers
    .handleRaw("githubAuth", ({ query }) =>
      Effect.flatMap(HttpServerRequest.HttpServerRequest, (request) => {
        const rootUrl = getRequestOrigin(request);

        return createGitHubAuthorizationRequest(rootUrl, query.redirect).pipe(
          Effect.flatMap((authorization) =>
            Effect.flatMap(getGitHubOAuthStateCookieOptions(rootUrl), (options) =>
              HttpServerResponse.setCookie(
                HttpServerResponse.redirect(authorization.url.toString()),
                getGitHubOAuthStateCookie(),
                authorization.stateCookieValue,
                options,
              ),
            ).pipe(Effect.orDie),
          ),
        );
      }),
    )
    .handleRaw("githubCallback", () =>
      Effect.flatMap(HttpServerRequest.HttpServerRequest, (request) => {
        const rootUrl = getRequestOrigin(request);
        const url = getRequestUrl(request);

        return completeGitHubAuthorization(
          rootUrl,
          url.searchParams.get("code"),
          url.searchParams.get("state"),
          request.cookies[getGitHubOAuthStateCookie()],
        ).pipe(
          Effect.flatMap((completed) =>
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
                  Effect.flatMap((response) =>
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
        );
      }),
    ),
);

const DiscussionRoutesLive = HttpApiBuilder.group(DiscussionApi, "discussion", (handlers) =>
  handlers
    .handle("getSession", () =>
      Effect.gen(function* () {
        const auth = yield* Effect.service(Auth);
        const authAvailable = yield* isGitHubAuthConfigured;
        const session = yield* auth.getSession;

        return new DiscussionSessionResponse({
          authAvailable,
          session: Option.getOrNull(session),
        });
      }),
    )

    .handle("getCommentStats", () =>
      Effect.flatMap(Effect.service(Comments), (comments) => comments.getCommentStats),
    )

    .handle("getThreadedComments", ({ query }) =>
      Effect.flatMap(Effect.service(Comments), (comments) =>
        comments.getThreadedComments(query.slug),
      ),
    )

    .handle("createComment", ({ payload }) =>
      Effect.flatMap(Effect.service(Comments), (comments) =>
        comments.createComment(payload),
      ),
    )

    .handle("deleteComment", ({ params }) =>
      Effect.flatMap(Effect.service(Comments), (comments) =>
        comments
          .deleteComment(params.commentId)
          .pipe(Effect.as(new DiscussionSuccess({ success: true }))),
      ),
    )

    .handle("getTopPosts", () =>
      Effect.flatMap(Effect.service(Comments), (comments) => comments.getTopPosts),
    )

    .handle("getLikes", ({ query }) =>
      Effect.flatMap(Effect.service(PostLikes), (likes) => likes.getLikes(query.slug)),
    )

    .handle("sendLike", ({ payload }) =>
      Effect.flatMap(Effect.service(PostLikes), (likes) => likes.sendLike(payload)),
    )

    .handle("signOut", () =>
      Effect.flatMap(HttpServerRequest.HttpServerRequest, (request) =>
        Effect.service(Auth).pipe(
          Effect.flatMap((auth) =>
            auth.signOut.pipe(
              Effect.flatMap(() => getDiscussionSessionCookieOptions(getRequestOrigin(request))),
              Effect.flatMap((options) =>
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
);

/**
 * The discussion services the route handlers read. The entry points provide this layer, and
 * the `SqlClient` and `GitHubConfiguration` under it, to the served router. One build makes
 * each layer once, so every service shares one pool.
 */
export const DiscussionServicesLive = Layer.mergeAll(Auth.layer, Comments.layer, PostLikes.layer);

/** The discussion API. It requires `DiscussionServicesLive`: `serve` provides it. */
export const ApiLive = HttpApiBuilder.layer(DiscussionApi).pipe(
  Layer.provide(DiscussionRoutesLive),
  Layer.provide(OAuthRoutesLive),
  Layer.provide(DiscussionRequestContextMiddlewareLive),
  Layer.provide(FailureBoundaryLayer.make(FailureBoundary, toHttpError)),
);
