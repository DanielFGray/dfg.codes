import { useEffect, useState, type RefObject } from 'react'
import { readTocEntries, type TocEntry } from './headings.js'

/**
 * The article's table of contents, read from the rendered body. The entries are read after
 * mount and again whenever the body's children change, because the MDX content and its
 * lazy components can mount after the layout does. The array keeps its identity while the
 * headings are unchanged.
 */
export function useTocEntries(body: RefObject<HTMLElement | null>): TocEntry[] {
  const [entries, setEntries] = useState<TocEntry[]>([])

  useEffect(() => {
    const el = body.current
    if (!el) return undefined
    const read = () => {
      const next = readTocEntries(el)
      setEntries(prev => (sameEntries(prev, next) ? prev : next))
    }
    read()
    const observer = new MutationObserver(read)
    observer.observe(el, { childList: true })
    return () => observer.disconnect()
  }, [body])

  return entries
}

function sameEntries(a: readonly TocEntry[], b: readonly TocEntry[]): boolean {
  return (
    a.length === b.length &&
    a.every(
      (entry, i) =>
        entry.id === b[i]?.id && entry.text === b[i]?.text && entry.level === b[i]?.level,
    )
  )
}
