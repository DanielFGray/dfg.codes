// Where articles live, and where they used to live.
import { matchPath } from 'react-router'

/** The route pattern of an article's page. */
export const ARTICLE_ROUTE = '/blog/:slug'

/** The article's page. */
export const articlePath = (slug: string): string => `/blog/${slug}`

/** Whether `pathname` is an article's page. */
export const isArticlePath = (pathname: string): boolean =>
  matchPath(ARTICLE_ROUTE, pathname) != null

/**
 * The /blog address for a legacy /articles one, or undefined when the path is not one.
 * Articles moved from `/articles/<slug>` to `/blog/<slug>`, and the list page to `/blog`.
 * The query string (`?tag=`) carries over unchanged.
 */
export function legacyArticleTarget(url: URL): string | undefined {
  const match = /^\/articles(\/[^/]+)?\/?$/.exec(url.pathname)
  if (!match) return undefined
  return `/blog${match[1] ?? ''}${url.search}`
}
