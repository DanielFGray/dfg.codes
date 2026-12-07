import { Schema as S } from 'effect'

import { ArticleSlug } from './discussion.js'

/** A search query as the address bar carries it: `?q=`. */
export const SearchUrlParams = S.Struct({ q: S.String.check(S.isMaxLength(200)) })

/** What a search matched: post slugs and project names, in no order. */
export class SearchMatches extends S.Class<SearchMatches, { readonly brand: unique symbol }>(
  'SearchMatches',
)({
  posts: S.Array(ArticleSlug),
  projects: S.Array(S.String),
}) {}

/** The query a URL asks for: `?q=` trimmed and cut to the length the API accepts. */
export const queryFrom = (params: URLSearchParams): string =>
  (params.get('q') ?? '').trim().slice(0, 200)
