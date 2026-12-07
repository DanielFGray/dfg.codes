/**
 * The site's top-level pages, in nav order. A page owns the pages under its route:
 * /blog/<slug> belongs to Blog, so the nav marks Blog current on an article.
 */
export const sitePages = [
  { id: 'home', route: '/', label: 'Home', shows: 'all' },
  { id: 'projects', route: '/projects', label: 'Projects', shows: 'projects' },
  { id: 'blog', route: '/blog', label: 'Blog', shows: 'posts' },
  { id: 'about', route: '/about', label: 'About' },
] as const

export type SitePage = (typeof sitePages)[number]
export type SitePageId = SitePage['id']

/** Whether `pathname` is the page's route or a page under it. Home owns only `/`. */
export const isCurrent = (page: Pick<SitePage, 'route'>, pathname: string): boolean =>
  pathname === page.route || (page.route !== '/' && pathname.startsWith(`${page.route}/`))

/** The nav position of the page that owns `pathname`, or undefined for a page outside the nav. */
export const navPosition = (pathname: string): number | undefined => {
  const position = sitePages.findIndex(p => isCurrent(p, pathname))
  return position === -1 ? undefined : position
}

/**
 * What a timeline view lists. Home, Blog and Projects are one timeline (routes/timeline.tsx)
 * under three addresses, and each address shows part of it.
 */
export type TimelineView = TimelinePage['shows']
type TimelinePage = Extract<SitePage, { shows: string }>

/** The timeline view at `pathname`, or undefined for a page that is not one. */
export const timelineView = (pathname: string): TimelineView | undefined =>
  sitePages.find((p): p is TimelinePage => p.route === pathname && 'shows' in p)?.shows

/** A rail page's id and title, from the nav. */
export const railLabel = (id: Exclude<SitePage, TimelinePage>['id']) => ({
  id,
  title: sitePages.find(p => p.id === id)!.label,
})
