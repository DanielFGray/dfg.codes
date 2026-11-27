import { Link, useLocation } from 'react-router'
import clsx from 'clsx'
import { toggleThemeWithWipe } from './page-motion.js'
import { MoonIcon, SunIcon } from './SocialIcons.js'
import { scrollOnClick } from './stack/scroll.js'
import { isCurrent, sections, type SectionRoute } from './stack/sections.js'

/** The stack page's in-page behaviour: which section is on screen, and how to scroll to one. */
export type StackScroll = { current: SectionRoute; goTo: (route: SectionRoute) => void }

/**
 * The site nav, fixed top right on every page. On the stack (`stack` given) a link scrolls
 * to its section and the current one follows the scroll; elsewhere a link navigates to the
 * section's route and the current one comes from the path.
 */
export function SiteNav({ stack }: { stack?: StackScroll }) {
  const { pathname } = useLocation()
  return (
    <nav
      aria-label="Sections"
      className="page-motion-nav fixed top-4 right-4 z-50 flex max-w-[calc(100vw-2rem)] items-center gap-3 rounded bg-stack-nav-bg px-3 py-1.5 text-[0.7rem] font-medium tracking-[0.14em] uppercase backdrop-blur sm:gap-4"
    >
      {sections.map(s => {
        const active = stack ? s.route === stack.current : isCurrent(s, pathname)
        const className = clsx(
          'hover:text-stack-accent',
          // The current item is in the accent.
          active ? 'text-stack-accent' : 'text-stack-muted',
        )
        return stack ? (
          <a
            key={s.id}
            href={s.route}
            aria-current={active ? 'true' : undefined}
            onClick={scrollOnClick(stack.goTo, s.route)}
            className={className}
          >
            {s.label}
          </a>
        ) : (
          <Link
            key={s.id}
            to={s.route}
            viewTransition
            aria-current={active ? 'page' : undefined}
            className={className}
          >
            {s.label}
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
