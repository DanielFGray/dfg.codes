import { type DatabaseError, db, runnerOn, toDatabaseError } from '@danielfgray/stompbox/db'
import { PgClient } from '@effect/sql-pg'
import { Config, Context, Effect, Layer, Option, Schema } from 'effect'
import type { SqlError } from 'effect/sql/SqlError'
import { SqlClient } from 'effect/sql/SqlClient'
import { sql } from 'kysely'

import type { DB } from '../generated/DB.js'
import { DiscussionRequestContext, type RequestContextValue } from './discussion/request-context.js'

/**
 * The API login's pool (`AUTH_DATABASE_URL`). Every query on it runs in `withVisitorRole`,
 * which switches the transaction to the visitor role, so row-level security applies.
 */
export class PgAuthDB extends Context.Service<PgAuthDB, SqlClient>()('dfg.codes/db/PgAuthDB', {
  make: Effect.service(SqlClient),
}) {
  static readonly layer = Layer.effect(this, this.make).pipe(
    Layer.provide(PgClient.layerConfig({ url: Config.Redacted('AUTH_DATABASE_URL') })),
  )
}

/**
 * The migration login's pool (`DATABASE_URL`). It acts as the owner, which row-level security
 * does not limit. Only signing in and sessions use it, through `ownerQuery`.
 */
export class PgRootDB extends Context.Service<PgRootDB, SqlClient>()('dfg.codes/db/PgRootDB', {
  make: Effect.service(SqlClient),
}) {
  static readonly layer = Layer.effect(this, this.make).pipe(
    Layer.provide(PgClient.layerConfig({ url: Config.Redacted('DATABASE_URL') })),
  )
}

/** The site's two pools. Build this layer once per process. */
export const DatabaseLive = Layer.mergeAll(PgAuthDB.layer, PgRootDB.layer)

/** Queries typed by the generated tables, run on the transaction `withVisitorRole` opens. */
export const query = db<DB>()

/** Queries typed by the generated tables, run on the owner's pool (`PgRootDB`). */
export const ownerQuery = runnerOn<DB, PgRootDB>(Effect.service(PgRootDB))

/** Runs `effect` in one transaction on the owner's pool. */
export const ownerTransaction = <A, E, R>(effect: Effect.Effect<A, E, R>) =>
  Effect.flatMap(Effect.service(PgRootDB), root => root.withTransaction(effect)).pipe(
    toDatabaseError,
  )

const visitorRole = Config.String('DATABASE_VISITOR').pipe(Config.withDefault('visitor'))

const requestHeadersJson = (context: RequestContextValue) => JSON.stringify(context.headers)

const requestIpAddress = (context: RequestContextValue) =>
  context.headers['cf-connecting-ip'] ??
  context.headers['x-real-ip'] ??
  context.headers['x-forwarded-for']?.split(',')[0]?.trim() ??
  '127.0.0.1'

const requestSessionId = (context: RequestContextValue) =>
  Option.match(context.sessionCookieId, {
    onNone: () => '',
    onSome: sessionCookieId => sessionCookieId,
  })

/**
 * Runs `effect` as the visitor role, with the request's headers, address and session for RLS.
 * It reads the request from `DiscussionRequestContext` and takes the pool from `auth`, so a
 * service built once on the shared pool still queries as each request's visitor.
 */
export const withAuthContext =
  (auth: SqlClient) =>
  <A, E, R>(effect: Effect.Effect<A, E, R>) =>
    Effect.flatMap(DiscussionRequestContext, context =>
      withVisitorRole(effect, {
        'dfgcodes.headers': requestHeadersJson(context),
        'dfgcodes.ip_address': requestIpAddress(context),
        'dfgcodes.session_id': requestSessionId(context),
      }),
    ).pipe(Effect.provideService(PgAuthDB, auth))

/**
 * Runs `effect` in one transaction that switches to the visitor role and sets `settings` until
 * it ends, on the API login's pool. A failure of the transaction itself (begin, commit) arrives as a `DatabaseError` too.
 */
export const withVisitorRole = <A, E, R>(
  effect: Effect.Effect<A, E, R>,
  settings: Readonly<Record<string, string>> = {},
): Effect.Effect<A, Exclude<E, SqlError> | DatabaseError, Exclude<R, SqlClient> | PgAuthDB> =>
  Effect.gen(function* () {
    const client = yield* PgAuthDB
    const role = yield* visitorRole.pipe(Effect.orDie)
    const configs = Object.entries({ role, ...settings })
    const applySettings = query.exec(k =>
      k.selectNoFrom(
        configs.map(([name, value], index) =>
          sql<string>`set_config(${name}, ${value}, true)`.as(`setting_${index}`),
        ),
      ),
    )
    return yield* client
      .withTransaction(Effect.andThen(applySettings, effect))
      .pipe(Effect.provideService(SqlClient, client))
  }).pipe(Effect.withSpan('db.withVisitorRole'), toDatabaseError)

const CurrentDatabase = Schema.Struct({ name: Schema.String })

/**
 * The database each pool is connected to. The API tests read them to refuse a run against a
 * development database, since the pools, not the URLs in the environment, are what the
 * requests use.
 */
export const connectedDatabaseNames = Effect.all({
  auth: withVisitorRole(
    query.one(CurrentDatabase, k => k.selectNoFrom(sql<string>`current_database()`.as('name'))),
  ),
  root: ownerQuery.one(CurrentDatabase, k =>
    k.selectNoFrom(sql<string>`current_database()`.as('name')),
  ),
}).pipe(Effect.map(({ auth, root }) => [auth.name, root.name]))
