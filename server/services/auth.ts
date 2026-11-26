import { Context, Effect, Layer, Option } from "effect";
import { SqlClient } from "effect/sql/SqlClient";

import {
  createConfiguredGitHubAuthorizationUrl,
  deleteDiscussionSession,
  GitHubConfiguration,
} from "../discussion/auth.js";
import { DiscussionRequestContext, requireSession } from "../discussion/request-context.js";

/**
 * The visitor's session and sign-in/out. The session itself is per request, so each method
 * reads it from `DiscussionRequestContext`; the pool and OAuth settings are shared.
 */
export class Auth extends Context.Service<Auth>()("dfg.codes/auth", {
  make: Effect.gen(function* () {
    const client = yield* SqlClient;
    const githubConfiguration = yield* GitHubConfiguration;

    return {
      getSession: Effect.map(DiscussionRequestContext, ({ session }) => session),
      requireSession,
      createGitHubAuthorizationUrl: Effect.fn("Auth.createGitHubAuthorizationUrl")(function* (
        redirectTo: string,
      ) {
        return yield* createConfiguredGitHubAuthorizationUrl(redirectTo).pipe(
          Effect.provideService(GitHubConfiguration, githubConfiguration),
        );
      }),
      signOut: Effect.flatMap(DiscussionRequestContext, ({ sessionCookieId }) =>
        Option.match(sessionCookieId, {
          onSome: (cookieId) =>
            deleteDiscussionSession(cookieId).pipe(Effect.provideService(SqlClient, client)),
          onNone: () => Effect.void,
        }),
      ),
    };
  }),
}) {
  static readonly layer = Layer.effect(this, this.make);
}
