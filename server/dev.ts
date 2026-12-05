// @effect-diagnostics-next-line nodeBuiltinImport:off -- Vite's middleware stack takes Node's request and response
import { IncomingMessage, ServerResponse } from 'node:http'
import { NodeHttpServerRequest } from '@effect/platform-node'
import { Effect, Layer, Option } from 'effect'
import { HttpServerResponse } from 'effect/http'
import type { ServerBuild } from 'react-router'
import { createServer as createViteServer } from 'vite'

import { Frontend, pagesOf, runSite, ServerError } from './site.js'

/**
 * The site from source: Vite compiles the client and the routes on request, and pushes edits
 * to the browser over its own HMR socket. Start it with `--conditions=development`, as
 * `react-router dev` would, so React Router resolves its development build.
 */
const ViteFrontend = Layer.effect(
  Frontend,
  Effect.gen(function* () {
    const vite = yield* Effect.acquireRelease(
      Effect.promise(() =>
        createViteServer({ server: { middlewareMode: true }, appType: 'custom' }),
      ),
      server => Effect.promise(() => server.close()),
    )

    return Frontend.of({
      // Vite writes its answer straight to Node's response, which the Effect server then
      // leaves alone, since it has ended. The returned response only reports the status.
      asset: request =>
        Effect.callback<Option.Option<HttpServerResponse.HttpServerResponse>, ServerError>(
          resume => {
            const incoming = NodeHttpServerRequest.toIncomingMessage(request)
            const response = NodeHttpServerRequest.toServerResponse(request)
            // The site's server speaks HTTP/1, and Vite takes only HTTP/1 messages.
            if (!(incoming instanceof IncomingMessage) || !(response instanceof ServerResponse)) {
              return resume(Effect.die(new Error('Vite serves HTTP/1 requests only')))
            }
            // `close` follows the end of the response, and also a client that hangs up.
            response.once('close', () =>
              resume(Effect.succeedSome(HttpServerResponse.empty({ status: response.statusCode }))),
            )
            vite.middlewares(incoming, response, (error?: unknown) =>
              resume(
                error === undefined
                  ? Effect.succeedNone
                  : Effect.fail(new ServerError({ cause: error })),
              ),
            )
          },
        ),
      pages: Effect.tryPromise({
        try: () => vite.ssrLoadModule('virtual:react-router/server-build') as Promise<ServerBuild>,
        catch: cause => new ServerError({ cause }),
      }).pipe(Effect.flatMap(build => pagesOf(build, 'development'))),
    })
  }),
)

// A dev host serves source and the dev database, so it stays on loopback unless HOST says.
runSite(ViteFrontend, { host: '127.0.0.1' })
