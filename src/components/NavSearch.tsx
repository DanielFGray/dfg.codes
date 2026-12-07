import { useEffect, useId, useRef, type FormEvent } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { clsx } from 'clsx'
import { timelineView } from '#~/lib/site-pages.js'
import { useRouteMotion } from './page-motion.js'

/** How long typing must pause before the box filters. */
const PAUSE_MS = 250

/**
 * The site's search box, in the nav. On a timeline view it filters that view: once typing
 * pauses it writes `?q=` and keeps the view's other filters. On any other page it opens
 * Home with the query. The first query adds a history entry and later ones replace it, so
 * Back returns to the page as it was before the search, not to each half-typed word.
 *
 * At rest it is a magnifier. The input opens while it is in use (focused, or holding a
 * query): inline on wider screens, as a bar under the nav on a phone. CSS decides this,
 * so the magnifier, which is the input's label, opens it before the page hydrates too, and
 * the GET form then searches on Enter.
 */
export function NavSearch() {
  const location = useLocation()
  const navigate = useNavigate()
  const motion = useRouteMotion()
  const inputId = useId()
  const urlQuery = new URLSearchParams(location.search).get('q') ?? ''
  const box = useRef<HTMLInputElement>(null)
  const pause = useRef<ReturnType<typeof setTimeout>>(undefined)

  // Back or a link can change the query. The box follows, unless typing it holds is still
  // waiting for its pause.
  useEffect(() => {
    if (box.current && pause.current === undefined) box.current.value = urlQuery
  }, [urlQuery])

  useEffect(() => () => clearTimeout(pause.current), [])

  // Reads the address when it runs, not when the keystroke rendered: a search started by
  // the previous pause may have changed it since.
  const search = (value: string) => {
    clearTimeout(pause.current)
    pause.current = undefined
    const { pathname, search: current } = window.location
    const onTimeline = timelineView(pathname) !== undefined
    const params = new URLSearchParams(onTimeline ? current : '')
    const searching = params.has('q')
    if (value.trim() === '') params.delete('q')
    else params.set('q', value)
    if (!onTimeline && !params.has('q')) return
    void navigate(`${onTimeline ? pathname : '/'}${params.size > 0 ? `?${params}` : ''}`, {
      replace: onTimeline && searching,
      preventScrollReset: true,
      viewTransition: motion,
    })
  }

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (box.current) search(box.current.value)
  }

  return (
    <form
      method="get"
      action={timelineView(location.pathname) === undefined ? '/' : location.pathname}
      role="search"
      onSubmit={onSubmit}
      className="flex items-center font-mono text-[0.7rem] tracking-normal normal-case"
    >
      <label
        htmlFor={inputId}
        // A press on the magnifier of an open, empty box would blur it (closing it) and the
        // click would focus it again (opening it): the box would jump. It keeps the focus.
        onMouseDown={event => {
          if (document.activeElement === box.current) event.preventDefault()
        }}
        className="cursor-pointer text-page-muted hover:text-page-accent"
      >
        <SearchIcon className="h-4 w-4" />
      </label>
      <input
        ref={box}
        id={inputId}
        type="search"
        name="q"
        aria-label="Search posts and projects"
        defaultValue={urlQuery}
        maxLength={200}
        placeholder="search"
        onChange={event => {
          const { value } = event.currentTarget
          clearTimeout(pause.current)
          pause.current = setTimeout(() => search(value), PAUSE_MS)
        }}
        className={clsx(
          // @tailwindcss/forms gives a search input a border, padding and its own type size;
          // this box takes the look of the text around it. At rest it has no width.
          'w-0 min-w-0 border-0 border-b border-transparent bg-transparent p-0 text-[length:inherit] leading-[inherit] text-page-strong transition-[width,margin] duration-150 placeholder:text-page-faint focus:ring-0 focus:outline-none',
          // A phone: a bar under the nav.
          'max-sm:in-use:absolute max-sm:in-use:inset-x-0 max-sm:in-use:top-full max-sm:in-use:mt-2 max-sm:in-use:w-auto max-sm:in-use:rounded max-sm:in-use:bg-page-nav-bg max-sm:in-use:px-3 max-sm:in-use:py-2 max-sm:in-use:backdrop-blur',
          // Wider screens: it widens in the nav's row.
          'sm:in-use:ml-2 sm:in-use:w-40 sm:in-use:border-page-line',
        )}
      />
    </form>
  )
}

/** A magnifying glass, drawn in the current colour. */
function SearchIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={className}>
      <circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" strokeWidth="2" />
      <path
        d="m20 20-4-4"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  )
}
