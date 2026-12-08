// The timeline's rows, derived from the article and project lists. Nothing here touches
// the DOM, so the grouping rules are unit-tested on their own.
import { filterByTags, tagsOf } from '#~/lib/tag-filter.js'
import type { ArticleMeta } from '#~/lib/articles.js'
import type { TimelineView } from '#~/lib/site-pages.js'
import type { ProjectEncoded } from '#~/services/projects.js'
import { yearOf } from './dates.js'

/** One row. `date` is an ISO date or date-time; rows sort by it as text. */
export type Entry =
  | { kind: 'post'; date: string; article: ArticleMeta }
  | { kind: 'project'; date: string; project: ProjectEncoded }

/** A year and its rows. */
export type YearGroup = { year: number; entries: readonly Entry[] }

/** Every row: each post at its date, and each project at its repository's creation date. */
export function timelineEntries(
  articles: readonly ArticleMeta[],
  projects: readonly ProjectEncoded[],
): Entry[] {
  return [
    ...articles.map((article): Entry => ({ kind: 'post', date: article.date, article })),
    ...projects.map((project): Entry => ({ kind: 'project', date: project.createdAt, project })),
  ]
}

/**
 * The rows a timeline view shows, with its tag filter's tags: `tags`, every tag of the
 * view's kinds, whatever the filters; and `intersectingTags`, the ones that still narrow
 * the rows (see `filterByTags`). With a search, only what it matched. A row of either kind
 * must carry every selected tag.
 */
export function shownEntries(
  articles: readonly ArticleMeta[],
  projects: readonly ProjectEncoded[],
  {
    view,
    tags,
    matches,
  }: {
    view: TimelineView
    tags: readonly string[]
    /** What the search matched, or null with no search. */
    matches: { readonly posts: readonly string[]; readonly projects: readonly string[] } | null
  },
): { entries: Entry[]; tags: string[]; intersectingTags: string[] } {
  const inView = timelineEntries(
    view === 'projects' ? [] : articles,
    view === 'posts' ? [] : projects,
  )
  const found =
    matches === null
      ? inView
      : inView.filter(entry =>
          entry.kind === 'post'
            ? matches.posts.includes(entry.article.slug)
            : matches.projects.includes(entry.project.name),
        )
  const tagged = filterByTags(found, tags, entryTags)
  return {
    entries: tagged.items,
    tags: tagsOf(inView, entryTags),
    intersectingTags: tagged.intersectingTags,
  }
}

/** A row's tags: a post's own, or a project's GitHub topics. */
export const entryTags = (entry: Entry): readonly string[] =>
  entry.kind === 'post' ? (entry.article.tags ?? []) : entry.project.tags

/**
 * The rows grouped by year, newest year first and newest row first within a year. A year
 * with no rows has no group.
 */
export function timelineYears(entries: readonly Entry[]): YearGroup[] {
  const byYear = new Map<number, Entry[]>()
  for (const entry of entries) {
    const year = yearOf(entry.date)
    byYear.set(year, [...(byYear.get(year) ?? []), entry])
  }
  return [...byYear]
    .toSorted(([a], [b]) => b - a)
    .map(([year, group]) => ({
      year,
      entries: group.toSorted((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0)),
    }))
}

/** A project row. */
export type ProjectEntry = Extract<Entry, { kind: 'project' }>

/**
 * A row as Home draws it: a post, or a run of projects with no post between them, which
 * Home folds into one summary row.
 */
export type FoldedRow = Extract<Entry, { kind: 'post' }> | ProjectRun

/**
 * Projects with no post between them, newest first. `key` names the post above the run,
 * or the top of the year, so a project that joins the run keeps the run's identity: React
 * keeps the row, and an open run stays open.
 */
export type ProjectRun = {
  kind: 'run'
  key: string
  projects: readonly [ProjectEntry, ...ProjectEntry[]]
}

/**
 * A year's rows, newest first, with each run of projects folded into one row. Home lists
 * posts first, and a visitor opens a run to see its projects. A run never crosses a year,
 * since each year folds its own rows.
 */
export function foldProjectRuns(year: number, entries: readonly Entry[]): FoldedRow[] {
  const rows: FoldedRow[] = []
  for (const entry of entries) {
    const last = rows.at(-1)
    if (entry.kind === 'post') rows.push(entry)
    else if (last?.kind === 'run')
      rows[rows.length - 1] = { ...last, projects: [...last.projects, entry] }
    else {
      const above = last === undefined ? 'top' : `after:${last.article.slug}`
      rows.push({ kind: 'run', key: `run:${year}:${above}`, projects: [entry] })
    }
  }
  return rows
}

/** How many names a run's summary lists before "and N more". */
const NamesShown = 4

/** "doot, postgres.garden, stompbox, herdr and 7 more": a run's projects, newest first. */
export function runNames(run: ProjectRun): string {
  const names = run.projects.map(entry => entry.project.name)
  const shown = names.slice(0, NamesShown).join(', ')
  const rest = names.length - NamesShown
  return rest > 0 ? `${shown} and ${rest} more` : shown
}
