/**
 * Page motion: the view transitions the site runs, one per moment.
 *
 *   open   - a Blog row to its article: the row's title glides into the rail heading
 *   return - an article to the home stack: the heading shrinks back into its row when the
 *            stack shows one, and the page crossfades
 *   rows   - a tag-filter change on the stack: rows that stay slide, the others fade
 *   theme  - the theme toggle: the new theme wipes down from the top
 *
 * Route moments are React Router `viewTransition` navigations; the theme moment starts its
 * own transition. `<html data-moment>` names the running moment, and page-motion.css keys
 * every timing and every moment-wide name on it. A title takes its shared name in its own
 * component, from `useViewTransitionState` on its article's path.
 */
import { useEffect, useLayoutEffect, useState } from 'react'
import { matchPath, useLocation, useViewTransitionState } from 'react-router'
import { toggleDarkMode } from '#src/lib/theme.js'
import './page-motion.css'

export type Moment = 'open' | 'return' | 'rows' | 'theme'

/** The shared name of the article title in the open and return moments. */
export const ARTICLE_TITLE = 'article-title'

const ARTICLE_ROUTE = '/blog/:slug'

/**
 * Tracks the route moment and writes it to `<html data-moment>`. Call it once, in the root
 * Layout: it must run above every page, because its landing scroll (see below) relies on a
 * parent's effects running after its children's.
 */
export function useRouteMoment(): void {
  const { pathname, key } = useLocation()
  const routing = useViewTransitionState('/*')
  const touchesArticle = useViewTransitionState(ARTICLE_ROUTE)
  const [running, setRunning] = useState<{ moment: Moment; from: string } | null>(null)

  // Latched during render, while the old page is still the one on screen: on Back the
  // router reports the two locations swapped, so the page on screen is what tells open
  // from return. The attribute must be on <html> before the router captures the old page,
  // which happens in an effect after this commit.
  if (routing && running === null) {
    setRunning({ moment: momentOf(touchesArticle, pathname), from: pathname })
  } else if (!routing && running !== null) {
    setRunning(null)
  }
  const moment = running?.moment

  useLayoutEffect(() => {
    if (moment) document.documentElement.dataset.moment = moment
    else delete document.documentElement.dataset.moment
  }, [moment])

  // A return lands where the stack puts it, the Blog section's top, so the row of the
  // article just left can sit below the fold and the heading would fly off screen. Once
  // the new page commits, the row is brought on screen before the router captures it.
  // This effect runs after the stack's own landing scroll because the Layout is its parent.
  const from = running?.moment === 'return' ? running.from : undefined
  useEffect(() => {
    if (!from) return
    const row = document.querySelector(`#blog a[href="${CSS.escape(from)}"]`)
    if (row && row.getBoundingClientRect().bottom > window.innerHeight) {
      row.scrollIntoView({ block: 'center', behavior: 'instant' })
    }
  }, [from, key])
}

/** The route moment of a transition that starts on `pathname`. */
function momentOf(touchesArticle: boolean, pathname: string): Moment {
  if (!touchesArticle) return 'rows'
  return matchPath(ARTICLE_ROUTE, pathname) ? 'return' : 'open'
}

/**
 * Flips the theme with the wipe. Reduced motion, or no View Transitions API: an instant
 * swap, since a transition with no animation would still capture the page and swallow
 * clicks for a frame.
 */
export function toggleThemeWithWipe(): void {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  if (reduce || !document.startViewTransition) {
    toggleDarkMode()
    return
  }
  const root = document.documentElement
  root.dataset.moment = 'theme'
  const transition = document.startViewTransition(toggleDarkMode)
  void transition.finished.finally(() => {
    if (root.dataset.moment === 'theme') delete root.dataset.moment
  })
}
