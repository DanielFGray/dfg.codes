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
  const match = /^\/articles(?:\/([^/]+))?\/?$/.exec(url.pathname)
  if (!match) return undefined
  const slug = match[1]
  if (slug === undefined) return `/blog${url.search}`
  return movedArticleTarget(slug) ?? `${articlePath(slug)}${url.search}`
}

// Posts that became a course on dfg.rocks.
const COURSE_URL = 'https://dfg.rocks/courses/b923f9a1-ae77-4daa-b434-67a06a8435a9'
const movedToCourse = new Set(['beginning-drums', 'rudimental-permutations'])

/** Where a post that left this site now lives, or undefined when it is still here. */
export const movedArticleTarget = (slug: string): string | undefined =>
  movedToCourse.has(slug) ? COURSE_URL : undefined
