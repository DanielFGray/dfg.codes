import { Link, useViewTransitionState } from 'react-router'
import { articlePath } from '#src/lib/article-paths.js'
import { formatDate, type ArticleMeta, type TocEntry } from '#src/lib/articles.js'
import { TableOfContents } from './TableOfContents.js'
import { ARTICLE_TITLE, useRouteMotion } from '#src/components/page-motion.js'

const faint = 'font-mono text-stack-faint'

/**
 * The article's rail: a link back to the blog, the title, date and tags, and the table of
 * contents. Sticky beside the prose from `md` up; on a phone it stacks above the prose and
 * the contents fold into a disclosure.
 */
export function ArticleRail({
  meta,
  headings,
  activeId,
}: {
  meta: ArticleMeta
  headings: readonly TocEntry[]
  activeId: string | undefined
}) {
  // Named only while a transition to or from this article runs, so it pairs with its row.
  // w-fit below: the morph's box hugs the text, not the rail's width.
  const morphing = useViewTransitionState(articlePath(meta.slug))
  const motion = useRouteMotion()
  return (
    <header className="pt-8 md:sticky md:top-0 md:max-h-dvh md:self-start md:overflow-y-auto md:py-12">
      <Link
        to="/blog"
        viewTransition={motion}
        className={`${faint} text-xs hover:text-stack-accent`}
      >
        ← blog
      </Link>
      <h1
        style={{ viewTransitionName: morphing ? ARTICLE_TITLE : undefined }}
        className="mt-6 w-fit text-2xl leading-tight font-semibold text-stack-strong"
      >
        {meta.title}
      </h1>
      <time dateTime={meta.date} className={`mt-4 block text-xs ${faint}`}>
        {formatDate(meta.date)}
      </time>
      {meta.tags && meta.tags.length > 0 && (
        <div className="mt-1 flex flex-wrap items-baseline gap-x-3 font-mono text-xs">
          <span className="text-stack-faint">tagged:</span>
          {/* contents: the <li>s join the label's row, so the first tag follows the label. */}
          <ul className="contents">
            {meta.tags.map(tag => (
              <li key={tag}>
                <Link
                  to={`/blog?tag=${encodeURIComponent(tag)}`}
                  viewTransition={motion}
                  className="text-stack-muted hover:text-stack-accent"
                >
                  {tag}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
      <TableOfContents headings={headings} activeId={activeId} className="mt-8 hidden md:block" />
      {headings.length > 0 && (
        <details className="mt-6 md:hidden">
          <summary className={`${faint} cursor-pointer text-xs`}>contents</summary>
          <TableOfContents headings={headings} activeId={activeId} className="mt-3" />
        </details>
      )}
    </header>
  )
}
