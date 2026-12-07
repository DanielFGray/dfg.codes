// Posts and projects by date, grouped by year: the Home, Blog and Projects views
// (routes/timeline.tsx), and the search page's results. Posts sit at their article dates;
// projects at their GitHub creation dates.
import type { ReactNode } from 'react'
import { Link, useLocation } from 'react-router'
import type { ArticleMeta } from '#~/lib/articles.js'
import { timelineView } from '#~/lib/site-pages.js'
import { ArticleLink } from '#~/components/ArticleLink.js'
import { ProjectName } from '#~/components/ProjectName.js'
import { useRouteMotion } from '#~/components/page-motion.js'
import { formatFull, formatMonthDay, yearOf } from './dates.js'
import { LatestComment, PostCounts, type PostActivity } from './discussion.js'
import { timelineYears, type Entry } from './entries.js'

/** A timeline view: the header, a count of what it shows, its filter, then the rows. */
export function Timeline({
  entries,
  activity,
  note,
  filter,
  empty,
}: {
  entries: readonly Entry[]
  /** Ranked by the API; null when it could not answer, and the rows show none. */
  activity: readonly PostActivity[] | null
  /** Appended to the count line: why something is missing. */
  note?: string
  filter?: ReactNode
  /** Said in place of the rows when there are none. */
  empty: string
}) {
  const years = entries.map(e => yearOf(e.date))
  const counts = [
    count(entries.filter(e => e.kind === 'post').length, 'post'),
    count(entries.filter(e => e.kind === 'project').length, 'project'),
    years.length > 0 ? `${Math.min(...years)}–${Math.max(...years)}` : null,
    note,
  ].filter(Boolean)

  return (
    <div className="mx-auto max-w-5xl px-4 pb-32 sm:px-8">
      <header className="pt-8 md:pt-12">
        <h1 className="text-[clamp(2rem,6vw,3.5rem)] font-light tracking-tight text-page-strong">
          Daniel F. Gray
        </h1>
        <p className="mt-2 max-w-[60ch] text-lg text-page-text">
          Full-stack developer and music teacher in Houston. Everything I have written and built,
          newest first.{' '}
          <a href="https://dfg.rocks" className="text-page-accent hover:text-page-strong">
            Music lessons at dfg.rocks ↗︎
          </a>
        </p>
        <p className="mt-3 font-mono text-xs text-page-faint">{counts.join(' · ')}</p>
      </header>
      <div className="mt-8">{filter}</div>
      {entries.length === 0 ? (
        <p className="py-4 font-mono text-xs text-page-faint">{empty}</p>
      ) : (
        <TimelineList id="timeline" entries={entries} activity={activity} className="mt-2" />
      )}
    </div>
  )
}

/** "3 posts", "1 project", or null for none, which the count line leaves out. */
const count = (n: number, noun: string) => (n === 0 ? null : `${n} ${noun}${n === 1 ? '' : 's'}`)

/**
 * Rows grouped by year, newest first, with a run of empty years as one line. Each row and
 * each year block carries `page-motion-row`, so a change of view or filter slides the ones
 * that stay and fades the rest.
 */
export function TimelineList({
  id,
  entries,
  activity: ranked,
  className,
}: {
  id?: string
  entries: readonly Entry[]
  activity: readonly PostActivity[] | null
  className?: string
}) {
  const activity = new Map(ranked?.map(post => [post.slug, post]))
  return (
    <div id={id} className={className}>
      {timelineYears(entries).map(block =>
        block.kind === 'gap' ? (
          <p
            key={`gap-${block.from}`}
            className="page-motion-row grid grid-cols-[4.5rem_1fr] gap-4 border-t border-dashed border-page-line py-2 font-mono text-xs text-page-faint md:grid-cols-[7rem_1fr]"
          >
            <span>{block.from === block.to ? block.from : `${block.from}–${block.to}`}</span>
            <span>Nothing dated.</span>
          </p>
        ) : (
          <YearSection
            key={block.year}
            year={block.year}
            entries={block.entries}
            activity={activity}
          />
        ),
      )}
    </div>
  )
}

function YearSection({
  year,
  entries,
  activity,
}: {
  year: number
  entries: readonly Entry[]
  activity: ReadonlyMap<string, PostActivity>
}) {
  return (
    <section
      aria-labelledby={`y${year}-title`}
      className="page-motion-row grid grid-cols-1 gap-x-4 border-t border-page-line md:grid-cols-[7rem_1fr]"
    >
      {/* top-nav: the year label holds below the fixed site nav. */}
      <div className="pt-4 md:sticky md:top-nav md:self-start md:pb-4">
        <h2
          id={`y${year}-title`}
          className="font-mono text-3xl font-light text-page-strong md:text-4xl"
        >
          {year}
        </h2>
        <p className="font-mono text-xs text-page-faint">
          {entries.length} {entries.length === 1 ? 'entry' : 'entries'}
        </p>
      </div>
      <ol className="pt-2 pb-4 md:pt-4">
        {entries.map(entry =>
          entry.kind === 'post' ? (
            <Row key={`post:${entry.article.slug}`} date={entry.date}>
              <PostRow article={entry.article} activity={activity.get(entry.article.slug)} />
            </Row>
          ) : (
            <Row key={`project:${entry.project.name}`} date={entry.date}>
              <ProjectName project={entry.project} />
              {entry.project.description && (
                <span className="ml-2 text-xs text-page-faint">{entry.project.description}</span>
              )}
            </Row>
          ),
        )}
      </ol>
    </section>
  )
}

function Row({ date, children }: { date: string; children: React.ReactNode }) {
  return (
    <li className="page-motion-row grid grid-cols-[4.5rem_1fr] gap-x-3 py-1.5">
      <time
        dateTime={date}
        title={formatFull(date)}
        className="pt-0.5 font-mono text-xs text-page-faint"
      >
        {formatMonthDay(date)}
      </time>
      <div className="min-w-0 text-sm break-words">{children}</div>
    </li>
  )
}

/** A post: title with reader counts, description, every tag, and the newest comment. */
function PostRow({
  article,
  activity,
}: {
  article: ArticleMeta
  activity: PostActivity | undefined
}) {
  return (
    <>
      <ArticleLink slug={article.slug} className="text-page-strong hover:text-page-accent">
        {article.title}
      </ArticleLink>
      <PostCounts post={activity} />
      {article.description && (
        <p className="mt-0.5 line-clamp-2 text-xs text-page-muted">{article.description}</p>
      )}
      {article.tags && article.tags.length > 0 && <TagLinks tags={article.tags} />}
      <LatestComment post={activity} />
    </>
  )
}

/**
 * A post's tags, each a link that filters the timeline view on screen to that tag. The
 * search page is not a view, so its rows filter Blog.
 */
function TagLinks({ tags }: { tags: readonly string[] }) {
  const { pathname } = useLocation()
  const motion = useRouteMotion()
  const target = timelineView(pathname) === undefined ? '/blog' : pathname
  return (
    <ul className="mt-0.5 flex flex-wrap gap-x-2 font-mono text-xs">
      {tags.map(tag => (
        <li key={tag}>
          <Link
            to={`${target}?tag=${encodeURIComponent(tag)}`}
            preventScrollReset
            viewTransition={motion && target === pathname}
            className="text-page-faint hover:text-page-accent"
          >
            {tag}
          </Link>
        </li>
      ))}
    </ul>
  )
}
