// The landing page: everything written and built, by date and grouped by year. Posts sit
// at their article dates; projects at their GitHub creation ("Started") and last push
// ("Worked on") dates.
import type { ArticleMeta } from '#src/lib/articles.js'
import type { ProjectEncoded } from '#src/services/projects.js'
import { ArticleLink } from '#src/components/ArticleLink.js'
import { formatFull, formatMonthDay } from './dates.js'
import { timelineEntries, timelineYears, type Entry, type Kind } from './entries.js'

const kinds: Record<Kind, { label: string; dot: string }> = {
  post: { label: 'Post', dot: 'bg-stack-accent' },
  started: { label: 'Started', dot: 'bg-[var(--c-green)]' },
  worked: { label: 'Worked on', dot: 'bg-[var(--c-teal)]' },
}

const titleLink = 'text-stack-strong hover:text-stack-accent'

export function Timeline({
  articles,
  projects,
}: {
  articles: readonly ArticleMeta[]
  /** Null when GitHub could not answer; the timeline then shows posts only. */
  projects: readonly ProjectEncoded[] | null
}) {
  const entries = timelineEntries(articles, projects ?? [])
  const blocks = timelineYears(entries)
  const datedProjects = new Set(entries.flatMap(e => (e.kind === 'post' ? [] : [e.title]))).size
  const years = blocks.flatMap(b => (b.kind === 'year' ? [b.year] : []))

  return (
    <div className="mx-auto max-w-5xl px-4 pb-32 sm:px-8">
      <header className="pt-8 md:pt-12">
        <h1 className="text-[clamp(2rem,6vw,3.5rem)] font-light tracking-tight text-stack-strong">
          Daniel F. Gray
        </h1>
        <p className="mt-2 max-w-[60ch] text-lg text-stack-text">
          Full-stack developer and music teacher in Houston. Everything I have written and built,
          newest first.{' '}
          <a href="https://dfg.rocks" className="text-stack-accent hover:text-stack-strong">
            Music lessons at dfg.rocks ↗︎
          </a>
        </p>
        <p className="mt-3 font-mono text-xs text-stack-faint">
          {articles.length} posts · {datedProjects} projects
          {years.length > 0 && ` · ${years.at(-1)}–${years[0]}`}
          {projects === null && ' · GitHub did not answer, so no projects are shown'}
        </p>
      </header>

      <div className="mt-10">
        {blocks.map(block =>
          block.kind === 'gap' ? (
            <p
              key={`gap-${block.from}`}
              className="grid grid-cols-[4.5rem_1fr] gap-4 border-t border-dashed border-stack-line py-2 font-mono text-xs text-stack-faint md:grid-cols-[7rem_1fr]"
            >
              <span>{block.from === block.to ? block.from : `${block.from}–${block.to}`}</span>
              <span>Nothing dated.</span>
            </p>
          ) : (
            <YearSection key={block.year} year={block.year} entries={block.entries} />
          ),
        )}
      </div>
    </div>
  )
}

function YearSection({ year, entries }: { year: number; entries: readonly Entry[] }) {
  return (
    <section
      aria-labelledby={`y${year}-title`}
      className="grid grid-cols-1 gap-x-4 border-t border-stack-line md:grid-cols-[7rem_1fr]"
    >
      {/* top-14: the year label holds below the fixed site nav. */}
      <div className="pt-4 md:sticky md:top-14 md:self-start md:pb-4">
        <h2
          id={`y${year}-title`}
          className="font-mono text-3xl font-light text-stack-strong md:text-4xl"
        >
          {year}
        </h2>
        <p className="font-mono text-xs text-stack-faint">
          {entries.length} {entries.length === 1 ? 'entry' : 'entries'}
        </p>
      </div>
      <ol className="pt-2 pb-4 md:pt-4">
        {entries.map(entry => (
          <TimelineRow
            key={`${entry.kind}:${entry.kind === 'post' ? entry.slug : entry.title}`}
            entry={entry}
          />
        ))}
      </ol>
    </section>
  )
}

function TimelineRow({ entry }: { entry: Entry }) {
  const kind = kinds[entry.kind]
  return (
    <li className="grid grid-cols-[4.5rem_1fr] gap-x-3 py-1.5 sm:grid-cols-[4.5rem_6.5rem_1fr]">
      <time
        dateTime={entry.date}
        title={formatFull(entry.date)}
        className="pt-0.5 font-mono text-xs text-stack-faint"
      >
        {formatMonthDay(entry.date)}
      </time>
      <span className="flex items-center gap-1.5 self-start pt-0.5 text-xs text-stack-muted max-sm:col-start-2 max-sm:row-start-2">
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
          <span className="text-stack-strong">{entry.title}</span>
        )}
        {entry.detail && <span className="ml-2 text-xs text-stack-faint">{entry.detail}</span>}
      </div>
    </li>
  )
}
