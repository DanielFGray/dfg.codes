import type { ArticleMeta, TocEntry } from '#~/lib/articles.js'
import { CommentSection } from '#~/components/Comments.js'
import { Prose } from '#~/components/Prose.js'
import { ArticleRail } from '#~/components/article/ArticleRail.js'
import { useScrollSpy } from '#~/components/article/useScrollSpy.js'
import { RailSlotProvider } from '#~/components/article/rail-slot.js'
import { SectionMenu } from '#~/components/article/SectionMenu.js'
import { ReadNext } from '#~/components/article/ReadNext.js'

/**
 * An article in the rail look: the rail (title, meta, table of contents) on the left and
 * the prose, the posts to read next and the comments on the right. Below `md` the rail stacks above the prose,
 * and the contents become a menu pinned to the bottom-left corner.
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
    <RailSlotProvider>
      <article className="grid grid-cols-1 gap-x-10 px-6 sm:px-12 md:grid-cols-[17rem_minmax(0,1fr)]">
        <ArticleRail meta={meta} headings={headings} activeId={activeId} />
        <div className="min-w-0 py-8 md:py-12">
          <Prose>{children}</Prose>
          <ReadNext current={meta} />
          <div className="mt-24 max-w-3xl">
            <CommentSection />
          </div>
        </div>
        <SectionMenu
          headings={headings}
          activeId={activeId}
          className="fixed bottom-4 left-4 z-40 flex max-w-[55vw] md:hidden"
        />
      </article>
    </RailSlotProvider>
  )
}
