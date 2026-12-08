// Posts and projects by date, grouped by year: the Home, Blog and Projects views
// (routes/timeline.tsx). Posts sit at their article dates; projects at their GitHub
// creation dates.
import type { ReactNode } from 'react'
import { Link, useLocation } from 'react-router'
import type { ArticleMeta } from '#~/lib/articles.js'
import { ArticleLink } from '#~/components/ArticleLink.js'
import { ProjectName } from '#~/components/ProjectName.js'
import { useRouteMotion } from '#~/components/page-motion.js'
import { formatDayRange, formatFull, formatMonthDay, yearOf, yearSpan } from './dates.js'
import { LatestComment, PostCounts, type PostActivity } from './discussion.js'
import {
  foldProjectRuns,
  runNames,
  timelineYears,
  type Entry,
  type ProjectEntry,
  type ProjectRun,
} from './entries.js'

/** A timeline view: the header, a count of what it shows, its filter, then the rows. */
export function Timeline({
  entries,
  activity,
  notes = [],
  filter,
  empty,
  foldProjects,
}: {
  entries: readonly Entry[]
  /** Fold each run of projects between posts into one row a visitor opens (Home). */
  foldProjects: boolean
  /** Ranked by the API; null when it could not answer, and the rows show none. */
  activity: readonly PostActivity[] | null
  /** Appended to the count line, such as the query or why something is missing. */
  notes?: readonly (string | null)[]
  filter?: ReactNode
  /** Said in place of the rows when there are none. */
  empty: string
}) {
  const years = entries.map(e => yearOf(e.date))
  const counts = [
    count(entries.filter(e => e.kind === 'post').length, 'post'),
    count(entries.filter(e => e.kind === 'project').length, 'project'),
    yearSpan(years),
    ...notes,
  ].filter(Boolean)

  return (
    <div className="mx-auto max-w-5xl px-4 pb-32 sm:px-8">
      <header className="pt-8 md:pt-12">
        <h1 className="text-[clamp(2rem,6vw,3.5rem)] font-light tracking-tight text-page-strong">
          Daniel F. Gray
        </h1>
        <p className="mt-2 max-w-[60ch] text-lg text-page-text">
          Full-stack developer and music teacher in Houston.
        </p>
        <p className="mt-3 font-mono text-xs text-page-faint">{counts.join(' · ')}</p>
      </header>
      <div className="mt-8">{filter}</div>
      {entries.length === 0 ? (
        <p className="py-4 font-mono text-xs text-page-faint">{empty}</p>
      ) : (
        <TimelineList entries={entries} activity={activity} foldProjects={foldProjects} />
      )}
    </div>
  )
}

/** "3 posts", "1 project", or null for none, which the count line leaves out. */
const count = (n: number, noun: string) => (n === 0 ? null : `${n} ${noun}${n === 1 ? '' : 's'}`)

/**
 * Rows grouped by year, newest first; a year with no rows is left out. Each row and each
 * year carries `page-motion-row`, so a change of view or filter slides the ones
 * that stay and fades the rest.
 */
function TimelineList({
  entries,
  activity: ranked,
  foldProjects,
}: {
  entries: readonly Entry[]
  activity: readonly PostActivity[] | null
  foldProjects: boolean
}) {
  const activity = new Map(ranked?.map(post => [post.slug, post]))
  return (
    <div id="timeline" className="mt-2">
      {timelineYears(entries).map(({ year, entries }) => (
        <YearSection
          key={year}
          year={year}
          entries={entries}
          activity={activity}
          foldProjects={foldProjects}
        />
      ))}
    </div>
  )
}

function YearSection({
  year,
  entries,
  activity,
  foldProjects,
}: {
  year: number
  entries: readonly Entry[]
  activity: ReadonlyMap<string, PostActivity>
  foldProjects: boolean
}) {
  const rows = foldProjects ? foldProjectRuns(year, entries) : entries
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
        {rows.map(row =>
          row.kind === 'run' ? (
            <RunRow key={row.key} run={row} />
          ) : row.kind === 'post' ? (
            <Row key={`post:${row.article.slug}`} date={row.date}>
              <PostRow article={row.article} activity={activity.get(row.article.slug)} />
            </Row>
          ) : (
            <ProjectRow key={`project:${row.project.name}`} entry={row} />
          ),
        )}
      </ol>
    </section>
  )
}

function ProjectRow({ entry: { date, project } }: { entry: ProjectEntry }) {
  return (
    <Row date={date}>
      <ProjectName project={project} />
      {project.description && (
        <span className="ml-2 text-xs text-page-faint">{project.description}</span>
      )}
      {project.tags.length > 0 && <TagLinks tags={project.tags} />}
    </Row>
  )
}

/**
 * A run of projects as one row: its days, its count and the first names. It opens in place
 * as a native disclosure, which works before hydration, and the browser keeps it open
 * while React re-renders the run, so a project the server pushes into it does not close it.
 */
function RunRow({ run }: { run: ProjectRun }) {
  const [newest, ...older] = run.projects
  const oldest = older.at(-1) ?? newest
  return (
    <li className="page-motion-row">
      <details className="timeline-run fold-motion group">
        <summary className="group/summary grid cursor-pointer list-none grid-cols-[4.5rem_1fr] gap-x-3 py-1.5 [&::-webkit-details-marker]:hidden">
          <span className="pt-0.5 font-mono text-xs text-page-faint">
            {formatDayRange(oldest.date, newest.date)}
          </span>
          <span className="min-w-0 text-sm break-words">
            <span className="text-page-muted group-hover/summary:text-page-accent">
              <span aria-hidden className="inline-block w-3 font-mono">
                <span className="group-open:hidden">+</span>
                <span className="hidden group-open:inline">−</span>
              </span>
              {count(run.projects.length, 'project')}
            </span>
            <span className="block text-xs text-page-faint group-open:hidden">{runNames(run)}</span>
          </span>
        </summary>
        <ol>
          {run.projects.map(entry => (
            <ProjectRow key={`project:${entry.project.name}`} entry={entry} />
          ))}
        </ol>
      </details>
    </li>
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
 * A row's tags, each a link that filters the timeline view on screen to that tag alone.
 * The search, if any, stays.
 */
function TagLinks({ tags }: { tags: readonly string[] }) {
  const { pathname, search } = useLocation()
  const motion = useRouteMotion()
  const withTag = (tag: string) => {
    const params = new URLSearchParams(search)
    params.set('tag', tag)
    return `${pathname}?${params}`
  }
  return (
    <ul className="mt-0.5 flex flex-wrap gap-x-2 font-mono text-xs">
      {tags.map(tag => (
        <li key={tag}>
          <Link
            to={withTag(tag)}
            preventScrollReset
            viewTransition={motion}
            className="text-page-faint hover:text-page-accent"
          >
            {tag}
          </Link>
        </li>
      ))}
    </ul>
  )
}
