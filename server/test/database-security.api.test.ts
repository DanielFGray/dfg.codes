import {
  c1,
  c2,
  c3,
  c4,
  c5,
  c6,
  c7,
  c8,
  roleContract,
  sessionLogin,
  visitorReach,
} from '@danielfgray/stompbox/checker'
import { ApiPool, OwnerPool } from '@danielfgray/stompbox/visitor'
import { expect, layer } from '@effect/vitest'
import { Effect } from 'effect'
import { SqlClient } from 'effect/sql/SqlClient'

import { TestDatabase } from './apiHarness.js'

/**
 * Everything the visitor role may reach once every migration has run. Row-level security
 * limits the tables further. A change to this list changes what anonymous and signed-in
 * readers can touch, so review it as a security change (check C3).
 */
const visitorSurface = [
  // The host creates the extensions in `public`.
  'extension citext in public',
  'extension pg_trgm in public',
  'extension pgcrypto in public',
  'function auth.current_session_id()',
  'function auth.uid()',
  'function public.comment_tree(integer,integer,integer)',
  'function public.comments_stats()',
  'function public.create_profile()',
  'function public.get_likes(text)',
  'function public.like_post(text,integer)',
  'function public.request_ip_address()',
  'function public.search(text)',
  'function public.search_corrections(text)',
  'function public.search_text(text)',
  'function public.search_vector(text[])',
  'function public.soft_delete_comment()',
  'function public.threaded_comments(text)',
  'function public.top_posts()',
  'schema auth',
  'schema public',
  'sequence public.comments_comment_id_seq SELECT,USAGE',
  'table public.comments DELETE,INSERT,SELECT,UPDATE',
  'table public.posts SELECT',
  'table public.profiles DELETE,INSERT,SELECT,UPDATE',
  'table public.projects SELECT',
]

layer(TestDatabase)('database security', it => {
  it.effect("the migrated database meets stompbox's checks C1 to C8", () =>
    Effect.gen(function* () {
      // The catalog checks read every role, so they run as the owner. The API pool's own
      // login is checked from that pool, since only there is it `session_user`.
      const catalog = Effect.gen(function* () {
        const roles = yield* roleContract
        const reach = yield* visitorReach(roles)
        return [
          ...(yield* c1(roles)),
          ...(yield* c2(roles)),
          ...c3(reach, visitorSurface),
          ...(yield* c4(roles)),
          ...(yield* c5(roles)),
          ...(yield* c6(roles)),
          ...(yield* c7(roles)),
          ...(yield* c8(roles)),
        ]
      }).pipe(Effect.provideService(SqlClient, yield* OwnerPool))
      const apiLogin = Effect.flatMap(roleContract, sessionLogin).pipe(
        Effect.provideService(SqlClient, yield* ApiPool),
      )

      const findings = [...(yield* catalog), ...(yield* apiLogin)]
      expect(
        findings
          .filter(finding => finding.level === 'error')
          .map(finding => `${finding.check} ${finding.object}: ${finding.problem}`),
      ).toEqual([])
    }),
  )

  // C1 to C8 miss an EXECUTE grant to PUBLIC on a function the visitor already reaches,
  // or on one in a schema the visitor cannot use, such as `hidden`.
  it.effect('no app function is executable by PUBLIC', () =>
    Effect.gen(function* () {
      const owner = yield* OwnerPool
      const rows = yield* owner`
        select p.oid::regprocedure::text as fn
        from pg_proc p
        join pg_namespace n on n.oid = p.pronamespace
        where n.nspname in ('public', 'auth', 'hidden')
          and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e')
          and has_function_privilege('public', p.oid, 'execute')
        order by fn`
      expect(rows).toEqual([])
    }),
  )
})
