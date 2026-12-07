// Posts and projects by date, grouped by year: the landing page, and (posts only) the Blog
// page's list. Posts sit at their article dates; projects at their GitHub creation dates.
import { Link } from 'react-router'
import type { ArticleMeta } from '#~/lib/articles.js'
import type { ProjectEncoded } from '#~/services/projects.js'
import { ArticleLink } from '#~/components/ArticleLink.js'
import { ProjectName } from '#~/components/ProjectName.js'
import { formatFull, formatMonthDay, yearOf } from './dates.js'
import { LatestComment, PostCounts, type PostActivity } from './discussion.js'
import { timelineEntries, timelineYears, type Entry } from './entries.js'

/** The landing page: a header, then every post and project. */
export function Timeline({
  articles,
  projects,
  activity,
}: {
  articles: readonly ArticleMeta[]
  /** Null when GitHub could not answer; the timeline then shows posts only. */
  projects: readonly ProjectEncoded[] | null
  /** Ranked by the API; null when it could not answer, and the rows show none. */
  activity: readonly PostActivity[] | null
}) {
  const entries = timelineEntries(articles, projects ?? [])
  const years = entries.map(e => yearOf(e.date))
  const datedProjects = entries.filter(e => e.kind === 'project').length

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
        <p className="mt-3 font-mono text-xs text-page-faint">
          {articles.length} posts · {datedProjects} projects
          {years.length > 0 && ` · ${Math.min(...years)}–${Math.max(...years)}`}
          {projects === null && ' · GitHub did not answer, so no projects are shown'}
        </p>
      </header>
      <TimelineList entries={entries} activity={activity} className="mt-10" />
    </div>
  )
}

/**
 * Rows grouped by year, newest first, with a run of empty years as one line. Each row
 * carries `page-motion-row`, so the Blog page's tag filter slides the rows that stay.
 */
export function TimelineList({
  entries,
  activity: ranked,
  className,
}: {
  entries: readonly Entry[]
  activity: readonly PostActivity[] | null
  className?: string
}) {
  const activity = new Map(ranked?.map(post => [post.slug, post]))
  return (
    <div className={className}>
      {timelineYears(entries).map(block =>
        block.kind === 'gap' ? (
          <p
            key={`gap-${block.from}`}
            className="grid grid-cols-[4.5rem_1fr] gap-4 border-t border-dashed border-page-line py-2 font-mono text-xs text-page-faint md:grid-cols-[7rem_1fr]"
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
      className="grid grid-cols-1 gap-x-4 border-t border-page-line md:grid-cols-[7rem_1fr]"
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
      {article.tags && article.tags.length > 0 && (
        <ul className="mt-0.5 flex flex-wrap gap-x-2 font-mono text-xs">
          {article.tags.map(tag => (
            <li key={tag}>
              <Link
                to={`/blog?tag=${encodeURIComponent(tag)}`}
                className="text-page-faint hover:text-page-accent"
              >
                {tag}
              </Link>
            </li>
          ))}
        </ul>
      )}
      <LatestComment post={activity} />
    </>
  )
}
