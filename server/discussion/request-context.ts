import { Unauthorized } from '@danielfgray/stompbox/http'
import { Context, Effect, Option } from 'effect'

import type { AuthSession } from '../../src/services/discussion.js'

export interface RequestContextValue {
  readonly headers: Readonly<Record<string, string>>
  readonly session: Option.Option<AuthSession>
  readonly sessionCookieId: Option.Option<string>
}

/**
 * The visitor's identity for one request.
 *
 * @perRequest: `DiscussionRequestContextMiddleware` provides it for each request.
 */
export class DiscussionRequestContext extends Context.Service<
  DiscussionRequestContext,
  RequestContextValue
>()('dfg.codes/request-context/DiscussionRequestContext') {}

export const makeDiscussionRequestContext = (
  headers: Headers | Readonly<Record<string, string>>,
  session: Option.Option<AuthSession> = Option.none(),
  sessionCookieId: Option.Option<string> = Option.none(),
): RequestContextValue => ({
  headers: headers instanceof Headers ? Object.fromEntries(headers.entries()) : headers,
  session,
  sessionCookieId,
})

/** The request's session, or `Unauthorized` when the visitor is signed out. */
export const requireSession = Effect.flatMap(DiscussionRequestContext, ({ session }) =>
  Effect.fromOption(
    session,
    () => new Unauthorized({ message: 'A signed-in session is required' }),
  ),
)
