import { Context, Effect, Layer, Schema } from 'effect'
import { sql } from 'kysely'

import { SearchMatches } from '../../src/services/search.js'
import { query } from '../db.js'

const MatchRow = Schema.Struct({ kind: Schema.Literals(['post', 'project']), key: Schema.String })

/**
 * Search over posts and projects: `public.search` in the database holds the matching rule.
 * Its query runs in the caller's `Visitor.run`, as the request's visitor.
 */
export class Search extends Context.Service<Search>()('dfg.codes/search', {
  make: Effect.succeed({
    find: Effect.fn('Search.find')(function* (q: string) {
      const rows = yield* query.all(MatchRow, db =>
        db.selectFrom(sql<typeof MatchRow.Type>`search(${q})`.as('s')).select(['s.kind', 's.key']),
      )
      return new SearchMatches({
        posts: rows.filter(row => row.kind === 'post').map(row => row.key),
        projects: rows.filter(row => row.kind === 'project').map(row => row.key),
      })
    }),
  }),
}) {
  static readonly layer = Layer.effect(this, this.make)
}
