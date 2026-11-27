/**
 * The site's top-level pages, in nav order. A page owns the pages under its route:
 * /blog/<slug> belongs to Blog, so the nav marks Blog current on an article.
 */
export const sitePages = [
  { id: 'home', route: '/', label: 'Home' },
  { id: 'about', route: '/about', label: 'About' },
  { id: 'projects', route: '/projects', label: 'Projects' },
  { id: 'blog', route: '/blog', label: 'Blog' },
  { id: 'uses', route: '/uses', label: 'Uses' },
] as const

export type SitePage = (typeof sitePages)[number]
export type SitePageId = SitePage['id']

/** Whether `pathname` is the page's route or a page under it. Home owns only `/`. */
export const isCurrent = (page: Pick<SitePage, 'route'>, pathname: string): boolean =>
  pathname === page.route || (page.route !== '/' && pathname.startsWith(`${page.route}/`))

/** A rail page's id and title, from the nav. */
export const railLabel = (id: Exclude<SitePageId, 'home'>) => ({
  id,
  title: sitePages.find(p => p.id === id)!.label,
})
