import { Config, Effect, FileSystem, Layer, Option, Path } from 'effect'
import { HttpPlatform, HttpServerResponse } from 'effect/http'
import type { ServerBuild } from 'react-router'

import { getRequestPathname } from './routes.js'
import { Frontend, pagesOf, runSite, ServerError } from './site.js'

/** The site from what `react-router build` wrote to dist/. */
const BuiltFrontend = Layer.effect(
  Frontend,
  Effect.gen(function* () {
    const path = yield* Path.Path
    const fileSystem = yield* FileSystem.FileSystem
    const serving = yield* Effect.context<FileSystem.FileSystem | HttpPlatform.HttpPlatform>()
    // This file runs from source (`bun server/index.ts`), so dist/ is its sibling.
    const distDirectory = path.resolve(
      yield* path.fromFileUrl(new URL('.', import.meta.url)),
      '../dist',
    )
    const clientDirectory = path.resolve(distDirectory, 'client')
    const serverBuildUrl = yield* path.toFileUrl(path.resolve(distDirectory, 'server/index.js'))
    const mode = yield* Config.Literals(['development', 'production', 'test'], 'NODE_ENV').pipe(
      Config.withDefault('production'),
    )
    const build = yield* Effect.tryPromise({
      try: () => import(serverBuildUrl.href) as Promise<ServerBuild>,
      catch: cause => new ServerError({ cause }),
    })
    const pages = yield* pagesOf(build, mode)

    const staticAsset = Effect.fnUntraced(function* (pathname: string) {
      if (pathname === '/') return Option.none()
      const assetPath = path.resolve(clientDirectory, pathname.replace(/^\//, ''))
      const inside =
        assetPath === clientDirectory || assetPath.startsWith(`${clientDirectory}${path.sep}`)
      if (!inside || !(yield* fileSystem.exists(assetPath))) return Option.none()
      if ((yield* fileSystem.stat(assetPath)).type !== 'File') return Option.none()

      const response = yield* HttpServerResponse.file(assetPath)
      return Option.some(
        pathname.startsWith('/assets/')
          ? HttpServerResponse.setHeader(
              response,
              'Cache-Control',
              'public, max-age=31536000, immutable',
            )
          : response,
      )
    })

    return Frontend.of({
      asset: request =>
        staticAsset(getRequestPathname(request.url)).pipe(
          Effect.provide(serving),
          Effect.mapError(cause => new ServerError({ cause })),
        ),
      pages: Effect.succeed(pages),
    })
  }),
)

runSite(BuiltFrontend, { host: '0.0.0.0' })
