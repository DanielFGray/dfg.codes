import { clsx } from 'clsx'
import type { MouseEvent } from 'react'
import type { TocEntry } from '#~/lib/articles.js'

/**
 * The article's h2 and h3 headings as links, with the section in view in the accent.
 * Renders nothing for an article without headings.
 */
export function TableOfContents({
  headings,
  activeId,
  className,
}: {
  headings: readonly TocEntry[]
  activeId: string | undefined
  className?: string
}) {
  if (headings.length === 0) return null
  return (
    <nav aria-label="Contents" className={className}>
      <ul className="space-y-1.5 border-l border-page-line">
        {headings.map(heading => (
          <li key={heading.id}>
            <a
              href={`#${heading.id}`}
              onClick={scrollToHeading(heading.id)}
              aria-current={heading.id === activeId ? 'location' : undefined}
              className={clsx(
                '-ml-px block border-l py-0.5 leading-snug motion-safe:transition-colors',
                heading.level === 3 ? 'pl-6 text-xs' : 'pl-3 text-sm',
                heading.id === activeId
                  ? 'border-page-accent text-page-accent'
                  : 'border-transparent text-page-muted hover:text-page-strong',
              )}
            >
              {heading.text}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  )
}

/**
 * Scrolls to a heading, smoothly unless the reader asks for reduced motion, and puts its
 * hash in the address without a new history entry. The router's own history state is
 * kept, so Back and Forward still line up with it.
 */
export function jumpToHeading(id: string) {
  const heading = document.getElementById(id)
  if (!heading) return
  const smooth = !window.matchMedia('(prefers-reduced-motion: reduce)').matches
  heading.scrollIntoView({ behavior: smooth ? 'smooth' : 'instant', block: 'start' })
  window.history.replaceState(window.history.state, '', `#${id}`)
}

/** A plain click jumps to the heading; a modified click (new tab, new window) is the browser's. */
function scrollToHeading(id: string) {
  return (event: MouseEvent<HTMLAnchorElement>) => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey) return
    if (!document.getElementById(id)) return
    event.preventDefault()
    jumpToHeading(id)
  }
}
