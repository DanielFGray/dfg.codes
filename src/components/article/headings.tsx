import { isValidElement, type ReactNode } from 'react'

/** One entry in an article's table of contents. */
export type TocEntry = { id: string; text: string; level: 2 | 3 }

/**
 * An article heading with an id from its text and a link to itself. The table of contents
 * reads these back out of the page with `readTocEntries`.
 */
export function LinkedHeading({
  as: Tag,
  children,
}: {
  as: 'h2' | 'h3' | 'h4'
  children: ReactNode
}) {
  const id = slugify(childrenToText(children))
  return (
    <Tag id={id} className="group">
      <a href={`#${id}`} className="text-inherit no-underline">
        <span data-heading-text className="hover:underline">
          {children}
        </span>
        <span
          aria-hidden="true"
          className="ml-2 text-sm opacity-0 transition-opacity group-hover:opacity-70 group-active:opacity-70"
        >
          🔗
        </span>
      </a>
    </Tag>
  )
}

/**
 * The h2 and h3 headings that sit directly in the article body. Headings nested inside a
 * component (a Scrollycoding step title, the comment section) are not sections of the
 * article, so they stay out.
 */
export function readTocEntries(body: ParentNode): TocEntry[] {
  return [...body.querySelectorAll<HTMLElement>(':scope > h2[id], :scope > h3[id]')].map(
    heading => ({
      id: heading.id,
      text: (heading.querySelector('[data-heading-text]') ?? heading).textContent ?? '',
      level: heading.tagName === 'H2' ? 2 : 3,
    }),
  )
}

function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\w\s-]/g, '')
    .replace(/\s+/g, '-')
}

function childrenToText(children: ReactNode): string {
  if (typeof children === 'string') return children
  if (typeof children === 'number') return String(children)
  if (Array.isArray(children)) return children.map(childrenToText).join('')
  if (isValidElement<{ children?: ReactNode }>(children))
    return childrenToText(children.props.children)
  return ''
}
