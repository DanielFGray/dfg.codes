import { db } from '@danielfgray/stompbox/db'
import { ApiPool, OwnerPool } from '@danielfgray/stompbox/visitor'
import { Config, Effect, Layer } from 'effect'
import { HttpMiddleware, HttpRouter, HttpServerResponse } from 'effect/http'
import { SqlClient } from 'effect/sql/SqlClient'
import { sql } from 'kysely'

/** Answers the platform health contract: up when both database pools answer. */
export const HealthLive = Layer.unwrap(
  Effect.gen(function* () {
    const commit = yield* Config.String('GIT_COMMIT').pipe(Config.withDefault('unknown'))
    const ping = db().exec(k => k.selectNoFrom(sql<number>`1`.as('health_check')))
    const clients = [yield* ApiPool, yield* OwnerPool]
    const pools = Effect.forEach(
      clients,
      client => Effect.provideService(ping, SqlClient, client),
      {
        concurrency: 'unbounded',
        discard: true,
      },
    )

    return HttpRouter.add(
      'GET',
      '/healthz',
      Effect.gen(function* () {
        const databaseUp = yield* pools.pipe(
          Effect.timeout('2 seconds'),
          Effect.as(true),
          Effect.catch(error =>
            Effect.logError('Health check: database unavailable', error).pipe(Effect.as(false)),
          ),
        )

        return yield* databaseUp
          ? HttpServerResponse.json({ status: 'ok', commit }, noStore).pipe(
              HttpMiddleware.withLoggerDisabled,
            )
          : HttpServerResponse.json(
              { status: 'error', commit, failed: ['database'] },
              { ...noStore, status: 503 },
            )
      }).pipe(Effect.withTracerEnabled(false)),
    )
  }),
)

/** The server span starts before routing, so the health path is excluded at the serve layer. */
export const HealthUntraced = HttpMiddleware.layerTracerDisabledForUrls(['/healthz'])

const noStore = { headers: { 'cache-control': 'no-store' } }
