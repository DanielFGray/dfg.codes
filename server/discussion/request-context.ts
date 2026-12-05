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

/**
 * The settings `Visitor.run` binds for this request, next to the session. The like functions
 * read the client's address from them (`public.request_ip_address()`) to tell anonymous
 * likers apart.
 */
export const requestSettings = (context: RequestContextValue) => ({
  'dfgcodes.headers': JSON.stringify(context.headers),
  'dfgcodes.ip_address': requestIpAddress(context),
})

const requestIpAddress = (context: RequestContextValue) =>
  context.headers['cf-connecting-ip'] ??
  context.headers['x-real-ip'] ??
  context.headers['x-forwarded-for']?.split(',')[0]?.trim() ??
  '127.0.0.1'
