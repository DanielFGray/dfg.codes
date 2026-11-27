import { clsx } from 'clsx'
import type { MouseEvent } from 'react'
import type { TocEntry } from '#src/lib/articles.js'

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
      <ul className="space-y-1.5 border-l border-stack-line">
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
                  ? 'border-stack-accent text-stack-accent'
                  : 'border-transparent text-stack-muted hover:text-stack-strong',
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
 * A plain click scrolls to the heading, smoothly unless the reader asks for reduced motion,
 * and puts its hash in the address without a new history entry. A modified click (new tab,
 * new window) is left to the browser.
 */
function scrollToHeading(id: string) {
  return (event: MouseEvent<HTMLAnchorElement>) => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey) return
    const heading = document.getElementById(id)
    if (!heading) return
    event.preventDefault()
    const smooth = !window.matchMedia('(prefers-reduced-motion: reduce)').matches
    heading.scrollIntoView({ behavior: smooth ? 'smooth' : 'instant', block: 'start' })
    // The router's own history state is kept, so Back and Forward still line up with it.
    window.history.replaceState(window.history.state, '', `#${id}`)
  }
}
