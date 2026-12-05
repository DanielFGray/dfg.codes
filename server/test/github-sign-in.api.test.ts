import { DatabaseError } from '@danielfgray/stompbox/db'
import { RequestSession, Visitor } from '@danielfgray/stompbox/visitor'
import { expect, layer } from '@effect/vitest'
import { Effect, Option, Schema } from 'effect'
import { SecureRandom } from 'effect/crypto'
import { sql } from 'kysely'

import { ownerQuery, query } from '../db.js'
import { TestDatabase } from './apiHarness.js'

// hidden.link_or_register_github is how a GitHub sign-in finds or creates its user. The OAuth
// round trip needs GitHub, so these call the function on the owner's pool, as sign-in does.

const randomHex = (bytes: number) =>
  Buffer.from(SecureRandom.randomBytesUnsafe(bytes)).toString('hex')

const Linked = Schema.Struct({ id: Schema.String, username: Schema.String })

type LinkedUser = { id: string; username: string }

const linkSql = (githubId: string, username: string) =>
  sql<LinkedUser>`hidden.link_or_register_github(${githubId}, ${username}, null)`.as('u')

/** Signs in a GitHub account; the scope's end removes the account and its user. */
const link = (githubId: string, username: string) =>
  Effect.acquireRelease(
    ownerQuery.one(Linked, db =>
      db.selectFrom(linkSql(githubId, username)).select(['u.id', 'u.username']),
    ),
    () =>
      ownerQuery
        .exec(db =>
          db
            .deleteFrom('auth.users')
            .where(
              'id',
              'in',
              db
                .selectFrom('auth.oauth_accounts')
                .select('user_id')
                .where('provider', '=', 'github')
                .where('provider_user_id', '=', githubId),
            ),
        )
        .pipe(Effect.orDie),
  )

layer(TestDatabase)('GitHub sign-in', it => {
  it.effect('a GitHub account signs in to the same user each time', () =>
    Effect.gen(function* () {
      const githubId = `itest-${randomHex(6)}`
      const username = `itest-${randomHex(6)}`
      const first = yield* link(githubId, username)
      const again = yield* link(githubId, 'a-name-github-now-reports')

      expect(first.username).toBe(username)
      expect(again).toEqual(first)
    }),
  )

  it.effect('a new GitHub account whose name is taken gets a numbered name', () =>
    Effect.gen(function* () {
      const username = `itest-${randomHex(6)}`
      const taken = yield* link(`itest-${randomHex(6)}`, username)
      const second = yield* link(`itest-${randomHex(6)}`, username)

      expect(taken.username).toBe(username)
      expect(second.username).toBe(`${username}-2`)
      expect(second.id).not.toBe(taken.id)
    }),
  )

  it.effect('the visitor cannot sign anyone in', () =>
    Effect.gen(function* () {
      const visitor = yield* Visitor
      const failure = yield* visitor
        .run(
          query.exec(db =>
            db.selectNoFrom(
              sql`hidden.link_or_register_github('itest-visitor', 'itest-visitor', null)`.as('u'),
            ),
          ),
        )
        .pipe(Effect.provideService(RequestSession, Option.none()), Effect.flip)

      expect(failure).toBeInstanceOf(DatabaseError)
      expect(Option.map(failure.report, report => report.code)).toEqual(Option.some('42501'))
    }),
  )
})
