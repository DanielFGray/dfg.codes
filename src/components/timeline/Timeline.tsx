// The landing page: everything written and built, by date and grouped by year. Posts sit
// at their article dates; projects at their GitHub creation ("Started") and last push
// ("Worked on") dates.
import type { ArticleMeta } from '#~/lib/articles.js'
import type { ProjectEncoded } from '#~/services/projects.js'
import { ArticleLink } from '#~/components/ArticleLink.js'
import { formatFull, formatMonthDay } from './dates.js'
import { LatestComment, PostCounts, TopPostsLine, type PostActivity } from './discussion.js'
import { timelineEntries, timelineYears, type Entry, type Kind } from './entries.js'

const kinds: Record<Kind, { label: string; dot: string }> = {
  post: { label: 'Post', dot: 'bg-page-accent' },
  started: { label: 'Started', dot: 'bg-[var(--c-green)]' },
  worked: { label: 'Worked on', dot: 'bg-[var(--c-teal)]' },
}

const titleLink = 'text-page-strong hover:text-page-accent'

export function Timeline({
  articles,
  projects,
  activity: ranked,
}: {
  articles: readonly ArticleMeta[]
  /** Null when GitHub could not answer; the timeline then shows posts only. */
  projects: readonly ProjectEncoded[] | null
  /** Ranked by the API; null when it could not answer, and the timeline shows none. */
  activity: readonly PostActivity[] | null
}) {
  const entries = timelineEntries(articles, projects ?? [])
  const blocks = timelineYears(entries)
  const datedProjects = new Set(entries.flatMap(e => (e.kind === 'post' ? [] : [e.title]))).size
  const years = blocks.flatMap(b => (b.kind === 'year' ? [b.year] : []))
  const activity = new Map(ranked?.map(post => [post.slug, post]))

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
          {years.length > 0 && ` · ${years.at(-1)}–${years[0]}`}
          {projects === null && ' · GitHub did not answer, so no projects are shown'}
        </p>
        <TopPostsLine articles={articles} activity={activity} />
      </header>

      <div className="mt-10">
        {blocks.map(block =>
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
        {entries.map(entry => (
          <TimelineRow
            key={`${entry.kind}:${entry.kind === 'post' ? entry.slug : entry.title}`}
            entry={entry}
            activity={entry.kind === 'post' ? activity.get(entry.slug) : undefined}
          />
        ))}
      </ol>
    </section>
  )
}

function TimelineRow({ entry, activity }: { entry: Entry; activity: PostActivity | undefined }) {
  const kind = kinds[entry.kind]
  return (
    <li className="grid grid-cols-[4.5rem_1fr] gap-x-3 py-1.5 sm:grid-cols-[4.5rem_6.5rem_1fr]">
      <time
        dateTime={entry.date}
        title={formatFull(entry.date)}
        className="pt-0.5 font-mono text-xs text-page-faint"
      >
        {formatMonthDay(entry.date)}
      </time>
      <span className="flex items-center gap-1.5 self-start pt-0.5 text-xs text-page-muted max-sm:col-start-2 max-sm:row-start-2">
        <span className={`h-2 w-2 flex-none rounded-full ${kind.dot}`} />
        {kind.label}
      </span>
      <div className="min-w-0 text-sm break-words max-sm:col-start-2 max-sm:row-start-1">
        {entry.kind === 'post' ? (
          <ArticleLink slug={entry.slug} className={titleLink}>
            {entry.title}
          </ArticleLink>
        ) : entry.href ? (
          <a href={entry.href} className={titleLink}>
            {entry.title}
          </a>
        ) : (
          <span className="text-page-strong">{entry.title}</span>
        )}
        <PostCounts post={activity} />
        {entry.detail && <span className="ml-2 text-xs text-page-faint">{entry.detail}</span>}
        <LatestComment post={activity} />
      </div>
    </li>
  )
}
