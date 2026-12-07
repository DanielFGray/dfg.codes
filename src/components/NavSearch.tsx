import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { flushSync } from 'react-dom'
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
 * It is a GET form, so Enter works before the page hydrates. On a phone, where the nav has
 * no room for it, a magnifier opens the box under the nav; it stays open while the URL
 * holds a query.
 */
export function NavSearch() {
  const location = useLocation()
  const navigate = useNavigate()
  const motion = useRouteMotion()
  const boxId = useId()
  const urlQuery = new URLSearchParams(location.search).get('q') ?? ''
  const box = useRef<HTMLInputElement>(null)
  const pause = useRef<ReturnType<typeof setTimeout>>(undefined)
  const [opened, setOpened] = useState(false)
  const open = opened || urlQuery !== ''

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

  // Focus in the tap's own handler, so a phone raises its keyboard.
  const openBox = () => {
    flushSync(() => setOpened(true))
    box.current?.focus()
  }

  return (
    <>
      <form
        id={boxId}
        method="get"
        action={timelineView(location.pathname) === undefined ? '/' : location.pathname}
        role="search"
        onSubmit={onSubmit}
        className={clsx(
          'font-mono text-[0.7rem] tracking-normal normal-case',
          // A phone: a bar under the nav, while open.
          open
            ? 'absolute top-full right-0 left-0 mt-2 rounded bg-page-nav-bg px-3 py-2 backdrop-blur'
            : 'hidden',
          // Wider screens: always in the nav's row.
          'sm:static sm:mt-0 sm:block sm:w-32 sm:rounded-none sm:bg-transparent sm:p-0 sm:backdrop-blur-none sm:focus-within:w-48',
        )}
      >
        <label className="flex items-center gap-2 border-b border-page-line">
          <SearchIcon className="h-3.5 w-3.5 shrink-0 text-page-muted" />
          <input
            ref={box}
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
            onBlur={event => {
              if (event.currentTarget.value === '') setOpened(false)
            }}
            // @tailwindcss/forms gives a search input a border, padding and its own type size;
            // this box takes the look of the text around it.
            className="min-w-0 flex-1 border-0 bg-transparent p-0 text-[length:inherit] leading-[inherit] text-page-strong placeholder:text-page-faint focus:ring-0 focus:outline-none"
          />
        </label>
      </form>
      <button
        type="button"
        aria-label="Search"
        aria-controls={boxId}
        aria-expanded={open}
        onClick={openBox}
        className="text-page-muted hover:text-page-accent sm:hidden"
      >
        <SearchIcon className="h-4 w-4" />
      </button>
    </>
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
