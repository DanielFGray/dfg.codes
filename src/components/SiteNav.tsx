import { Link, useLocation } from 'react-router'
import { clsx } from 'clsx'
import { isArticlePath } from '#src/lib/article-paths.js'
import { isCurrent, sitePages } from '#src/lib/site-pages.js'
import { toggleThemeWithWipe, useRouteMotion } from './page-motion.js'
import { MoonIcon, SunIcon } from './SocialIcons.js'

/**
 * The site nav, fixed top right on every page. A link leaving an article runs the return
 * moment; a link between two other pages is a plain navigation (see page-motion.ts).
 */
export function SiteNav() {
  const { pathname } = useLocation()
  const motion = useRouteMotion()
  return (
    <nav
      aria-label="Site"
      className="page-motion-nav fixed top-4 right-4 z-50 flex max-w-[calc(100vw-2rem)] items-center gap-3 rounded bg-stack-nav-bg px-3 py-1.5 text-[0.7rem] font-medium tracking-[0.14em] uppercase backdrop-blur sm:gap-4"
    >
      {sitePages.map(p => {
        const active = isCurrent(p, pathname)
        return (
          <Link
            key={p.id}
            to={p.route}
            viewTransition={motion && isArticlePath(pathname)}
            aria-current={active ? 'page' : undefined}
            className={clsx(
              'hover:text-stack-accent',
              // The current item is in the accent.
              active ? 'text-stack-accent' : 'text-stack-muted',
            )}
          >
            {p.label}
          </Link>
        )
      })}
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
      className="text-stack-muted hover:text-stack-accent"
    >
      <SunIcon className="h-4 w-4 fill-none stroke-current dark:hidden" />
      <MoonIcon className="hidden h-4 w-4 fill-none stroke-current dark:block" />
    </button>
  )
}
