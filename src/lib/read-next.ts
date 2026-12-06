import type { ArticleMeta } from './article-meta'

/** Tags that say nothing about a post's topic: one is on most posts, the other is a state. */
const broadTags = new Set(['programming', 'unfinished'])

/**
 * Up to `count` posts to offer after `current`. Posts that share the most topic tags with
 * it come first; ties go to the higher-ranked post, then the newer. The top-ranked posts
 * fill the rest of the list. `ranked` holds slugs in rank order; when it is empty (the
 * discussion API did not answer), the list holds related posts only.
 */
export function readNext(
  current: ArticleMeta,
  articles: readonly ArticleMeta[],
  ranked: readonly string[],
  count = 3,
): ArticleMeta[] {
  const topics = new Set(current.tags?.filter(tag => !broadTags.has(tag)))
  const rank = new Map(ranked.map((slug, index) => [slug, index]))
  const rankOf = (article: ArticleMeta) => rank.get(article.slug) ?? ranked.length
  const shared = (article: ArticleMeta) => article.tags?.filter(tag => topics.has(tag)).length ?? 0

  const others = articles.filter(article => article.slug !== current.slug)
  const related = others
    .filter(article => shared(article) > 0)
    .toSorted(
      (a, b) => shared(b) - shared(a) || rankOf(a) - rankOf(b) || b.date.localeCompare(a.date),
    )
    .slice(0, count)
  const chosen = new Set(related.map(article => article.slug))
  const top = others
    .filter(article => rank.has(article.slug) && !chosen.has(article.slug))
    .toSorted((a, b) => rankOf(a) - rankOf(b))
  return [...related, ...top].slice(0, count)
}
