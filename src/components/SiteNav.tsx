import { Link, useLocation } from 'react-router'
import { clsx } from 'clsx'
import { isArticlePath } from '#~/lib/article-paths.js'
import { isCurrent, sitePages, timelineView } from '#~/lib/site-pages.js'
import { toggleThemeWithWipe, useRouteMotion } from './page-motion.js'
import { SearchForm, SearchIcon } from './SearchForm.js'
import { MoonIcon, SunIcon } from './SocialIcons.js'

/**
 * The site nav, fixed top right on every page. A link leaving an article runs the return
 * moment, and a link between two timeline views runs the rows moment; any other link is a
 * plain navigation (see page-motion.ts).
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
            viewTransition={
              motion &&
              (isArticlePath(pathname) || (timelineView(pathname) !== undefined && 'shows' in p))
            }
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
      {pathname !== '/search' && <NavSearch />}
      <ThemeToggle />
    </nav>
  )
}

/**
 * A box on wider screens; on a phone, where the nav has no room for one, a link to the
 * search page. The search page has its own box, so the nav leaves this out there.
 */
function NavSearch() {
  return (
    <>
      <SearchForm
        label={<SearchIcon className="h-3.5 w-3.5 shrink-0 text-page-muted" />}
        placeholder="search"
        className="hidden w-32 border-b border-page-line font-mono text-[0.7rem] tracking-normal normal-case focus-within:w-48 sm:block"
      />
      <Link
        to="/search"
        aria-label="Search"
        className="text-page-muted hover:text-page-accent sm:hidden"
      >
        <SearchIcon className="h-4 w-4" />
      </Link>
    </>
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
