// The timeline's rows, derived from the article and project lists. Nothing here touches
// the DOM, so the grouping rules are unit-tested on their own.
import { filterByTags } from '#~/lib/article-filter.js'
import type { ArticleMeta } from '#~/lib/articles.js'
import type { TimelineView } from '#~/lib/site-pages.js'
import type { ProjectEncoded } from '#~/services/projects.js'
import { yearOf } from './dates.js'

/** One row. `date` is an ISO date or date-time; rows sort by it as text. */
export type Entry =
  | { kind: 'post'; date: string; article: ArticleMeta }
  | { kind: 'project'; date: string; project: ProjectEncoded }

/** A year with rows, or a run of years with none (`from` is the newer end). */
export type YearBlock =
  | { kind: 'year'; year: number; entries: readonly Entry[] }
  | { kind: 'gap'; from: number; to: number }

/** Every row: each post at its date, and each project at its start (see `projectEntries`). */
export function timelineEntries(
  articles: readonly ArticleMeta[],
  projects: readonly ProjectEncoded[],
): Entry[] {
  return [
    ...articles.map((article): Entry => ({ kind: 'post', date: article.date, article })),
    ...projects.flatMap(projectEntries),
  ]
}

/**
 * The rows a timeline view shows, and the tags that still narrow them (see `filterByTags`).
 * A post must carry every selected tag. A project carries no tags, so any selected tag
 * hides the projects.
 */
export function shownEntries(
  articles: readonly ArticleMeta[],
  projects: readonly ProjectEncoded[],
  { view, tags }: { view: TimelineView; tags: readonly string[] },
): { entries: Entry[]; intersectingTags: string[] } {
  const posts =
    view === 'projects' ? { articles: [], intersectingTags: [] } : filterByTags(articles, tags)
  const shownProjects = view === 'posts' || tags.length > 0 ? [] : projects
  return {
    entries: timelineEntries(posts.articles, shownProjects),
    intersectingTags: posts.intersectingTags,
  }
}

/**
 * A project's row, at its repository's creation date. A project with no creation date (no
 * public repository) has no row, so the site does not show it.
 */
export function projectEntries(project: ProjectEncoded): Entry[] {
  if (project.createdAt === null) return []
  return [{ kind: 'project', date: project.createdAt, project }]
}

/**
 * The rows grouped by year, newest year first and newest row first within a year. Every
 * year from the newest row to the oldest appears, and each run of consecutive years with
 * no rows is one gap block, so the stream shows the quiet stretches without a block apiece.
 */
export function timelineYears(entries: readonly Entry[]): YearBlock[] {
  const byYear = new Map<number, Entry[]>()
  for (const entry of entries) {
    const year = yearOf(entry.date)
    byYear.set(year, [...(byYear.get(year) ?? []), entry])
  }
  const years = [...byYear.keys()]
  if (years.length === 0) return []
  const blocks: YearBlock[] = []
  for (let year = Math.max(...years); year >= Math.min(...years); year--) {
    const group = byYear.get(year)
    const previous = blocks.at(-1)
    if (group) {
      const newestFirst = group.toSorted((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0))
      blocks.push({ kind: 'year', year, entries: newestFirst })
    } else if (previous?.kind === 'gap') {
      previous.to = year
    } else {
      blocks.push({ kind: 'gap', from: year, to: year })
    }
  }
  return blocks
}
