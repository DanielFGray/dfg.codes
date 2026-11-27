import { Fragment, useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate, useNavigationType } from 'react-router'
import type { ArticleMeta } from '#src/lib/articles.js'
import type { ProjectEncoded } from '#src/services/projects.js'
import { SplitScreen } from './SplitScreen.js'
import { About, Blog, Projects, Uses } from './RailSections.js'
import { SiteNav } from '#src/components/SiteNav.js'
import { nameOpacity, sectionAtLine } from './scroll.js'
import { sections, type SectionId, type SectionRoute } from './sections.js'

export type StackData = {
  articles: readonly ArticleMeta[]
  tags: readonly string[]
  /** Null when GitHub could not answer and there is no list to show. */
  projects: readonly ProjectEncoded[] | null
}

/** How long the scroll must be still before the URL follows it. */
const SETTLE_MS = 120

/**
 * The home page: a split screen, then the content sections in `sections` order. Every section route
 * renders this same page; the router location names the section it opens at. The
 * document scrolls, and the address bar follows it (see `useStackScroll`).
 */
export function Stack({ data }: { data: StackData }) {
  const splitRef = useRef<HTMLElement>(null)
  const nameRef = useRef<HTMLDivElement>(null)
  const { current, goTo } = useStackScroll()
  useFadingName(splitRef, nameRef)
  const content: Record<Exclude<SectionId, 'start'>, React.ReactNode> = {
    about: <About />,
    projects: <Projects projects={data.projects} />,
    blog: <Blog articles={data.articles} tags={data.tags} />,
    uses: <Uses />,
  }

  return (
    // self-start: the root layout's body is a flex row of viewport height, which would
    // otherwise stretch this box (and its background) to one screen.
    <div className="w-full self-start bg-stack-bg text-stack-text">
      <SplitScreen ref={splitRef} goTo={goTo} />
      {sections.map(({ id }) => id !== 'start' && <Fragment key={id}>{content[id]}</Fragment>)}
      <FadingName ref={nameRef} />
      <SiteNav stack={{ current, goTo }} />
    </div>
  )
}

function FadingName({ ref }: { ref: React.Ref<HTMLDivElement> }) {
  return (
    <div
      ref={ref}
      className="pointer-events-none fixed top-1/2 left-1/2 z-40 -translate-x-1/2 -translate-y-1/2 mix-blend-difference"
    >
      <h1 className="text-[clamp(1.5rem,4vw,3rem)] font-light tracking-[0.1em] whitespace-nowrap text-white uppercase">
        Daniel F. Gray
      </h1>
    </div>
  )
}

/**
 * Scroll and the address bar.
 *
 * On mount the page scrolls to the section its route names (unless the browser already
 * restored a scroll position). As the visitor scrolls, the URL is replaced with the route
 * of the section under the middle of the screen once the scroll has been still for
 * SETTLE_MS, so a fast flick through three sections rewrites the URL once.
 *
 * The URL is replaced, never pushed: a push would put one history entry per section in
 * the Back button. The router's own `history.state` is kept so its scroll restoration
 * still finds this entry.
 */
function useStackScroll() {
  const location = useLocation()
  const start = sections.find(section => section.route === location.pathname)?.route ?? '/'
  const [current, setCurrent] = useState<SectionRoute>(start)
  const currentRef = useRef<SectionRoute>(start)
  // The scroll handler outlives the render that created it (its effect re-runs only when
  // the section changes), so it reads the router's latest search through this ref.
  const searchRef = useRef(location.search)
  const navigationType = useNavigationType()
  const navigate = useNavigate()

  const commit = (route: SectionRoute, replace = true) => {
    if (route === currentRef.current) return
    currentRef.current = route
    setCurrent(route)
    void navigate(route + searchRef.current, {
      replace,
      preventScrollReset: true,
    })
  }

  const goTo = (route: SectionRoute) => {
    const section = sections.find(s => s.route === route)
    const smooth = !window.matchMedia('(prefers-reduced-motion: reduce)').matches
    document
      .getElementById(section?.id ?? '')
      ?.scrollIntoView({ behavior: smooth ? 'smooth' : 'instant', block: 'start' })
    commit(route, false)
  }

  useEffect(() => {
    searchRef.current = location.search
  }, [location.search])

  // Route changes from Back or explicit navigation must align the document. A replace
  // caused by scrolling already has the document at the right section.
  useEffect(() => {
    currentRef.current = start
    setCurrent(start)
    if (navigationType !== 'REPLACE' && start !== '/') {
      document
        .getElementById(sections.find(section => section.route === start)?.id ?? '')
        ?.scrollIntoView({
          behavior: 'instant',
          block: 'start',
        })
    }

    let timer: ReturnType<typeof setTimeout> | undefined
    const settle = () => {
      const boxes = sections.map(s => {
        const rect = document.getElementById(s.id)?.getBoundingClientRect()
        return { route: s.route, top: rect?.top ?? 0, bottom: rect?.bottom ?? 0 }
      })
      const route = sectionAtLine(boxes, window.innerHeight / 2)
      if (route) commit(route as SectionRoute)
    }
    const onScroll = () => {
      clearTimeout(timer)
      timer = setTimeout(settle, SETTLE_MS)
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      window.removeEventListener('scroll', onScroll)
      clearTimeout(timer)
    }
  }, [start, navigationType])

  return { current, goTo }
}

/** Writes the name's opacity from the split screen's position, once per frame at most. */
function useFadingName(
  splitRef: React.RefObject<HTMLElement | null>,
  nameRef: React.RefObject<HTMLDivElement | null>,
) {
  useEffect(() => {
    let frame = 0
    const fade = () => {
      frame = 0
      const split = splitRef.current
      const name = nameRef.current
      if (!split || !name) return
      const gap = split.getBoundingClientRect().bottom - name.getBoundingClientRect().bottom
      const startGap = (window.innerHeight - name.offsetHeight) / 2
      const opacity = nameOpacity(gap, startGap)
      name.style.opacity = String(opacity)
      // Hidden, not just transparent, so a screen reader skips it once it has faded.
      name.style.visibility = opacity === 0 ? 'hidden' : ''
    }
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(fade)
    }
    fade()
    window.addEventListener('scroll', schedule, { passive: true })
    window.addEventListener('resize', schedule)
    return () => {
      window.removeEventListener('scroll', schedule)
      window.removeEventListener('resize', schedule)
      cancelAnimationFrame(frame)
    }
  }, [splitRef, nameRef])
}
