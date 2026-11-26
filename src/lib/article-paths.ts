// Where articles live, and where they used to live.

/** The article's page. */
export const articlePath = (slug: string): string => `/blog/${slug}`

/**
 * The /blog address for a legacy /articles one, or undefined when the path is not one.
 * Articles moved from `/articles/<slug>` to `/blog/<slug>`; the list page moved into
 * the home stack's Blog section. The query string (`?tag=`) carries over unchanged.
 */
export function legacyArticleTarget(url: URL): string | undefined {
  const match = /^\/articles(\/[^/]+)?\/?$/.exec(url.pathname)
  if (!match) return undefined
  return `/blog${match[1] ?? ''}${url.search}`
}
