import { db } from '@danielfgray/stompbox/db'
import { Features } from '@danielfgray/stompbox/delivery'
import { ApiPool, OwnerPool, ownerDb, Visitor, visitorDb } from '@danielfgray/stompbox/visitor'
import { NodeServices } from '@effect/platform-node'
import { Effect, Layer, Schema } from 'effect'
import { SqlClient } from 'effect/sql/SqlClient'
import { sql } from 'kysely'

import type { DB } from '../generated/DB.js'

/**
 * The site's database layer, built once per process. `ApiPool` logs in as the API login
 * (`AUTH_DATABASE_URL`); request code runs on it through `Visitor.run`, as the visitor role,
 * so row-level security applies. `OwnerPool` logs in as the migration login (`DATABASE_URL`),
 * which acts as the owner; signing in, sessions and the search index's writers use it, through
 * `ownerQuery`.
 *
 * Building `Visitor` checks the role contract. The schema comes from graphile-migrate, not
 * stompbox delivery, so `Features` is empty and the version check has nothing to compare.
 */
export const DatabaseLive = Visitor.layer.pipe(
  Layer.provide(Layer.mergeAll(Layer.succeed(Features, []), NodeServices.layer)),
  Layer.provideMerge(Layer.mergeAll(ApiPool.layer, OwnerPool.layer)),
)

/** Queries typed by the generated tables, run in the visitor transaction `Visitor.run` opens. */
export const query = visitorDb<DB>()

/**
 * Queries typed by the generated tables, run on the owner's pool. `ownerQuery.withTransaction`
 * runs an effect in one owner transaction.
 */
export const ownerQuery = ownerDb<DB>()

const CurrentDatabase = Schema.Struct({ name: Schema.String })
const currentDatabase = db<DB>().one(CurrentDatabase, k =>
  k.selectNoFrom(sql<string>`current_database()`.as('name')),
)

/**
 * The database each pool is connected to. The API tests read them to refuse a run against a
 * development database, since the pools, not the URLs in the environment, are what the
 * requests use.
 */
export const connectedDatabaseNames = Effect.all([ApiPool, OwnerPool]).pipe(
  Effect.flatMap(clients =>
    Effect.forEach(clients, client =>
      currentDatabase.pipe(
        Effect.provideService(SqlClient, client),
        Effect.map(({ name }) => name),
      ),
    ),
  ),
)
