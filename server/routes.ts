import { Effect, Layer } from 'effect'
import { HttpRouter, HttpServerRequest, HttpServerResponse } from 'effect/http'

import { getCrossOriginHeaders } from './cross-origin.js'
import { ApiLive } from './discussion/api.js'
import { PageViewsLive } from './page-views.js'
import { ProjectRoutesLive } from './projects/routes.js'

export function getRequestPathname(url: string): string {
  return decodeURIComponent(new URL(url, 'http://localhost').pathname)
}

export const CrossOriginHeadersLive = HttpRouter.middleware(
  effect =>
    Effect.gen(function* () {
      const request = yield* HttpServerRequest.HttpServerRequest
      const response = yield* effect
      const pathname = getRequestPathname(request.url)

      return HttpServerResponse.setHeaders(response, getCrossOriginHeaders(pathname))
    }).pipe(Effect.withSpan('routes.crossOriginHeaders')),
  { global: true },
)

export const DiscussionNotFoundLive = HttpRouter.add(
  '*',
  '/api/*',
  Effect.succeed(HttpServerResponse.text('Not found', { status: 404 })),
)

/**
 * The API as one router: the discussion API, the project routes, the 404 for unknown `/api`
 * paths, and the cross-origin headers on all of them. The site (`server/site.ts`) and the API tests serve it, so
 * both see the same routes.
 */
export const DiscussionApiLive = Layer.mergeAll(
  ApiLive,
  PageViewsLive,
  ProjectRoutesLive,
  DiscussionNotFoundLive,
).pipe(Layer.provide(CrossOriginHeadersLive))
