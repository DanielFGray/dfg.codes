import { useEffect, useState } from 'react'
import { activeHeading } from './scroll-spy.js'

/** A heading is the current one once its top scrolls above this fraction of the viewport. */
const SPY_LINE = 0.25

/**
 * The id of the heading the reader is in, measured once per animation frame while the page
 * scrolls or resizes. `headings` must keep its identity between renders (the route's loader
 * data does): a new array re-attaches the listeners.
 */
export function useScrollSpy(headings: readonly { id: string }[]): string | undefined {
  const [activeId, setActiveId] = useState<string>()

  useEffect(() => {
    let frame = 0
    const track = () => {
      frame = 0
      const tops = headings.map(heading => ({
        id: heading.id,
        top: document.getElementById(heading.id)?.getBoundingClientRect().top ?? Infinity,
      }))
      const atBottom =
        window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2
      setActiveId(activeHeading(tops, window.innerHeight * SPY_LINE, atBottom))
    }
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(track)
    }
    track()
    window.addEventListener('scroll', schedule, { passive: true })
    window.addEventListener('resize', schedule)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('scroll', schedule)
      window.removeEventListener('resize', schedule)
    }
  }, [headings])

  return activeId
}
