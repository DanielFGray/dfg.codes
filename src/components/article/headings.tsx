import type { ReactNode } from 'react'

/** The props MDX passes a markdown heading; `remark-headings` writes its `id`. */
export type HeadingProps = { id: string; children: ReactNode }

/** An article heading with a link to itself. */
export function LinkedHeading({
  as: Tag,
  id,
  children,
}: HeadingProps & { as: 'h2' | 'h3' | 'h4' }) {
  return (
    <Tag id={id} className="group">
      <a href={`#${id}`} className="text-inherit no-underline">
        <span className="hover:underline">{children}</span>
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
