import { useEffect, useState } from 'react'

/**
 * The choices to dock: each one whose first introduction has scrolled up out of view,
 * and each one with no introduction at all, which docks as soon as the page loads so the
 * reader can still change it.
 *
 * It follows the scroll position, so scrolling back above an introduction undocks that
 * choice. It starts empty, on the server and in the first browser render alike, because
 * the introductions report their elements only once they mount; the first measure after
 * that decides.
 */
export function useDocked(
  dimensions: Readonly<Record<string, readonly string[]>>,
  introductions: ReadonlyMap<string, ReadonlySet<HTMLElement>>,
): ReadonlySet<string> {
  const [docked, setDocked] = useState<ReadonlySet<string>>(() => new Set())
  useEffect(() => {
    let frame = 0
    const measure = () => {
      frame = 0
      const next = dockedNow(dimensions, introductions)
      setDocked(prev => (sameSet(prev, next) ? prev : next))
    }
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(measure)
    }
    measure()
    window.addEventListener('scroll', schedule, { passive: true })
    window.addEventListener('resize', schedule, { passive: true })
    return () => {
      window.removeEventListener('scroll', schedule)
      window.removeEventListener('resize', schedule)
      cancelAnimationFrame(frame)
    }
  }, [dimensions, introductions])
  return docked
}

function dockedNow(
  dimensions: Readonly<Record<string, readonly string[]>>,
  introductions: ReadonlyMap<string, ReadonlySet<HTMLElement>>,
): Set<string> {
  const docked = new Set<string>()
  for (const dimension of Object.keys(dimensions)) {
    const els = [...(introductions.get(dimension) ?? [])]
    if (els.length === 0) {
      docked.add(dimension)
      continue
    }
    const firstBottom = Math.min(...els.map(el => el.getBoundingClientRect().bottom))
    if (firstBottom < 0) docked.add(dimension)
  }
  return docked
}

const sameSet = (a: ReadonlySet<string>, b: ReadonlySet<string>) =>
  a.size === b.size && [...a].every(x => b.has(x))
