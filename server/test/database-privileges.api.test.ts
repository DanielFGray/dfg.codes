import { OwnerPool } from '@danielfgray/stompbox/visitor'
import { expect, layer } from '@effect/vitest'
import { Effect, Schema } from 'effect'

import { TestDatabase } from './apiHarness.js'

// Catalog checks over every function the app's owner defines. The stompbox checker is not
// part of `bun run test`, so these keep the grants and search paths from regressing.

/** The functions the app's migrations define: those in its schemas, outside extensions. */
const APP_FUNCTIONS_FROM = `
  from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
  where n.nspname in ('public', 'auth', 'hidden')
    and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e')
`

const Privilege = Schema.Tuple([Schema.Struct({ executable: Schema.Boolean })])

/** Ends the probe's transaction with a rollback, carrying out what the probe read. */
class ProbeRolledBack extends Schema.TaggedError<
  ProbeRolledBack,
  { readonly brand: unique symbol }
>()('ProbeRolledBack', { executable: Schema.Boolean }) {}

layer(TestDatabase)('database privileges', it => {
  it.effect('a function the owner creates is not executable by PUBLIC', () =>
    Effect.gen(function* () {
      const root = yield* OwnerPool
      const publicMayRun = yield* root
        .withTransaction(
          Effect.gen(function* () {
            yield* root`create function public.probe_default_privileges() returns integer language sql as 'select 1'`
            const [{ executable }] = yield* root`
              select has_function_privilege('public', 'public.probe_default_privileges()', 'execute') as executable
            `.pipe(Effect.flatMap(Schema.decodeUnknownEffect(Privilege)))
            return yield* new ProbeRolledBack({ executable })
          }),
        )
        .pipe(Effect.catchTag('ProbeRolledBack', probe => Effect.succeed(probe.executable)))
      expect(publicMayRun).toBe(false)
    }),
  )

  it.effect('no app function is executable by PUBLIC', () =>
    Effect.gen(function* () {
      const root = yield* OwnerPool
      const rows = yield* root.unsafe(`
        select p.oid::regprocedure::text as fn ${APP_FUNCTIONS_FROM}
          and has_function_privilege('public', p.oid, 'execute')
        order by fn`)
      expect(rows).toEqual([])
    }),
  )

  it.effect('every security definer function ends its search_path with pg_temp', () =>
    Effect.gen(function* () {
      const root = yield* OwnerPool
      const rows = yield* root.unsafe(`
        select p.oid::regprocedure::text as fn ${APP_FUNCTIONS_FROM}
          and p.prosecdef
          and not exists (
            select 1 from unnest(coalesce(p.proconfig, '{}')) setting
            where setting ~ '^search_path=.*pg_temp$'
          )
        order by fn`)
      expect(rows).toEqual([])
    }),
  )
})
