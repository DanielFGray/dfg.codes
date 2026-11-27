import type { ArticleMeta, TocEntry } from '#src/lib/articles.js'
import { CommentSection } from '#src/components/Comments.js'
import { Prose } from '#src/components/Prose.js'
import { ArticleRail } from '#src/components/article/ArticleRail.js'
import { useScrollSpy } from '#src/components/article/useScrollSpy.js'

/**
 * An article in the rail look: the rail (title, meta, table of contents) on the left and
 * the prose with its comments on the right. Below `md` the rail stacks above the prose.
 */
export function ArticleLayout({
  meta,
  headings,
  children,
}: {
  meta: ArticleMeta
  headings: readonly TocEntry[]
  children: React.ReactNode
}) {
  const activeId = useScrollSpy(headings)
  return (
    <article className="grid grid-cols-1 gap-x-10 px-6 sm:px-12 md:grid-cols-[17rem_minmax(0,1fr)]">
      <ArticleRail meta={meta} headings={headings} activeId={activeId} />
      <div className="min-w-0 py-8 md:py-12">
        <Prose>{children}</Prose>
        <div className="mt-24 max-w-3xl">
          <CommentSection />
        </div>
      </div>
    </article>
  )
}
