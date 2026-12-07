import { Link, useLocation } from 'react-router'
import { clsx } from 'clsx'
import { isCurrent, sitePages } from '#~/lib/site-pages.js'
import { toggleThemeWithWipe, useRouteMotion } from './page-motion.js'
import { NavSearch } from './NavSearch.js'
import { MoonIcon, SunIcon } from './SocialIcons.js'

/**
 * The site nav, fixed top right on every page. Every link runs a moment (page-motion.ts):
 * return when it leaves an article, rows between two timeline views, and a slide in nav
 * order otherwise.
 */
export function SiteNav() {
  const { pathname } = useLocation()
  const motion = useRouteMotion()
  return (
    <nav
      aria-label="Site"
      className="page-motion-nav fixed top-4 right-4 z-50 flex max-w-[calc(100vw-2rem)] items-center gap-3 rounded bg-page-nav-bg px-3 py-1.5 text-[0.7rem] font-medium tracking-[0.14em] uppercase backdrop-blur sm:gap-4"
    >
      {sitePages.map(p => {
        const active = isCurrent(p, pathname)
        return (
          <Link
            key={p.id}
            to={p.route}
            viewTransition={motion}
            aria-current={active ? 'page' : undefined}
            className={clsx(
              'hover:text-page-accent',
              // The current item is in the accent.
              active ? 'text-page-accent' : 'text-page-muted',
            )}
          >
            {p.label}
          </Link>
        )
      })}
      <NavSearch />
      <ThemeToggle />
    </nav>
  )
}

function ThemeToggle() {
  return (
    <button
      type="button"
      aria-label="Toggle dark mode"
      onClick={toggleThemeWithWipe}
      className="text-page-muted hover:text-page-accent"
    >
      <SunIcon className="h-4 w-4 fill-none stroke-current dark:hidden" />
      <MoonIcon className="hidden h-4 w-4 fill-none stroke-current dark:block" />
    </button>
  )
}
