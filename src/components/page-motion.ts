/**
 * Page motion: the view transitions the site runs, one per moment.
 *
 *   open   - an article's row (on a timeline view) to its article: the
 *            row's title glides into the rail heading
 *   return - an article to another page: the heading shrinks back into its row when that
 *            page lists the article, and the page crossfades
 *   views  - a change of timeline view (Home, Blog, Projects): rows, year blocks and tag
 *            pills that stay slide, the others fade
 *   rows   - a change of the view's filters: rows and year blocks slide or fade, and the
 *            tag filter stays live, so the next press lands while the rows move
 *   slide-left, slide-right
 *          - any other move between two nav pages (About to or from a timeline view):
 *            the pages sit in a row in nav order, and the new page pushes the old one
 *            out from its side. slide-left brings in a page further right in the nav
 *   theme  - the theme toggle: the new theme wipes down from the top
 *
 * Route moments are React Router `viewTransition` navigations. The theme moment, and the
 * rows moment for a project list the server pushes, start their own (`runMoment`). `<html data-moment>` names the running moment, and page-motion.css keys
 * every timing and every moment-wide name on it. A title takes its shared name in its own
 * component, from `useViewTransitionState` on its article's path.
 *
 * Only these moments request a transition. A replayed transition can also come from a
 * page change, so the views and rows moments check the transition's source and destination locations.
 */
import { useContext, useEffect, useLayoutEffect, useState, useSyncExternalStore } from 'react'
import { UNSAFE_ViewTransitionContext, useLocation, useViewTransitionState } from 'react-router'
import { ARTICLE_ROUTE, isArticlePath } from '#~/lib/article-paths.js'
import { navPosition, timelineView } from '#~/lib/site-pages.js'
import { toggleDarkMode } from '#~/lib/theme.js'
import './page-motion.css'

export type Moment = 'open' | 'return' | 'views' | 'rows' | 'slide-left' | 'slide-right' | 'theme'

/** The shared name of the article title in the open and return moments. */
export const ARTICLE_TITLE = 'article-title'

const REDUCED_MOTION = '(prefers-reduced-motion: reduce)'

/**
 * Whether a link or navigation should request its route moment: false under reduced
 * motion. A transition with no animation still captures the page, and while it captures,
 * every click lands on <html>, so reduced motion asks for no transition at all. React
 * Router has no router-wide switch, so each `viewTransition` call site reads this. The
 * server renders no transitions; the client value follows after hydration.
 */
export function useRouteMotion(): boolean {
  return useSyncExternalStore(subscribeReducedMotion, wantsMotion, () => false)
}

const wantsMotion = () => !window.matchMedia(REDUCED_MOTION).matches

function subscribeReducedMotion(onChange: () => void) {
  const query = window.matchMedia(REDUCED_MOTION)
  query.addEventListener('change', onChange)
  return () => query.removeEventListener('change', onChange)
}

/**
 * Tracks the route moment and writes it to `<html data-moment>`. Call it once, in the root
 * Layout: it must run above every page, because its landing scroll (see below) relies on a
 * parent's effects running after its children's.
 */
export function useRouteMoment(): void {
  const { pathname, key } = useLocation()
  const routing = useViewTransitionState('/*')
  const touchesArticle = useViewTransitionState(ARTICLE_ROUTE)
  const transition = useContext(UNSAFE_ViewTransitionContext)
  const [running, setRunning] = useState<{ moment: Moment; from: string } | null>(null)

  // Latched during render, while the old page is still the one on screen: on Back the
  // router reports the two locations swapped, so the page on screen is what tells open
  // from return. The attribute must be on <html> before the router captures the old page,
  // which happens in an effect after this commit.
  if (routing && running === null && transition.isTransitioning) {
    const moment = momentOf(
      touchesArticle,
      pathname,
      transition.currentLocation,
      transition.nextLocation,
    )
    if (moment) setRunning({ moment, from: pathname })
  } else if (!routing && running !== null) {
    setRunning(null)
  }
  const moment = running?.moment

  useLayoutEffect(() => {
    if (moment) document.documentElement.dataset.moment = moment
    else delete document.documentElement.dataset.moment
  }, [moment])

  // Back lands where the visitor left the page (ScrollRestoration), so the row of the
  // article just left is on screen. A link back (the rail's "← blog", the nav) is a new
  // visit and lands at the top, where the row can sit off screen and the heading would fly
  // there. Once the new page commits, the row is brought on screen before the router
  // captures it. This effect runs after ScrollRestoration's landing scroll, which is a
  // layout effect inside this Layout.
  const from = running?.moment === 'return' ? running.from : undefined
  useEffect(() => {
    if (!from) return
    const row = document.querySelector(`main a[href="${CSS.escape(from)}"]`)
    const box = row?.getBoundingClientRect()
    if (row && box && (box.top < 0 || box.bottom > window.innerHeight)) {
      row.scrollIntoView({ block: 'center', behavior: 'instant' })
    }
  }, [from, key])
}

/**
 * The route moment, classified from the transition's source and destination. `pathname`
 * is the page on screen; the router may report the other two swapped (see above), so the
 * destination is whichever of them is not on screen.
 */
function momentOf(
  touchesArticle: boolean,
  pathname: string,
  previousLocation: ReturnType<typeof useLocation>,
  nextLocation: ReturnType<typeof useLocation>,
): Moment | null {
  if (touchesArticle) return isArticlePath(pathname) ? 'return' : 'open'
  const destination =
    nextLocation.pathname === pathname ? previousLocation.pathname : nextLocation.pathname
  if (timelineView(pathname) !== undefined && timelineView(destination) !== undefined) {
    return pathname === destination ? 'rows' : 'views'
  }
  const from = navPosition(pathname)
  const to = navPosition(destination)
  if (from === undefined || to === undefined || from === to) return null
  return to > from ? 'slide-left' : 'slide-right'
}

/** Flips the theme with the wipe. */
export function toggleThemeWithWipe(): void {
  runMoment('theme', toggleDarkMode)
}

/**
 * Runs `update` as `moment`, for a moment that no navigation starts: the theme toggle, or
 * a project list the server pushed. `update` must change the DOM before it returns (a
 * React state update goes through `flushSync`). It applies at once, with no transition,
 * under reduced motion, without the View Transitions API, or while another moment runs:
 * a transition with no animation would still capture the page and swallow clicks for a
 * frame, and a new transition would cut short the one running.
 */
export function runMoment(moment: Moment, update: () => void): void {
  const root = document.documentElement
  if (!wantsMotion() || !document.startViewTransition || root.dataset.moment) {
    update()
    return
  }
  root.dataset.moment = moment
  const transition = document.startViewTransition(update)
  void transition.finished.finally(() => {
    if (root.dataset.moment === moment) delete root.dataset.moment
  })
}
