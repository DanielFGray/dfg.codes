import { clsx } from 'clsx'

/**
 * The article body in the stack colours (`.article-prose` in index.css). Text keeps a
 * reading measure; a `full-bleed` child (Scrollycoding, a wide editor) fills the column.
 */
export function Prose({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      className={clsx(
        'article-prose prose prose-md max-w-none [&>:not(.full-bleed)]:max-w-3xl',
        className,
      )}
      {...props}
    />
  )
}

export function Callout({
  title,
  children,
  collapsible,
  ...props
}: {
  children: React.ReactNode
  title?: React.ReactNode
  collapsible?: boolean
} & React.HTMLAttributes<HTMLElement>) {
  const isCollapsible = collapsible && title
  const Element = isCollapsible ? 'details' : 'blockquote'
  const Title = isCollapsible ? 'summary' : 'div'
  return (
    <Element
      {...props}
      className="-mx-6 rounded-xl border-0 bg-primary-100/50 px-8 not-italic shadow-lg shadow-primary-400/40 dark:bg-primary-800/40 dark:text-primary-200 dark:shadow-black/40"
    >
      {title && <Title className="mt-4 pb-4 text-xl font-semibold">{title}</Title>}
      {children}
    </Element>
  )
}
