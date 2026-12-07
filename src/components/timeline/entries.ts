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

/** A year and its rows. */
export type YearGroup = { year: number; entries: readonly Entry[] }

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
 * With a search, only what it matched. A post must carry every selected tag. A project
 * carries no tags, so any selected tag hides the projects.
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
): { entries: Entry[]; intersectingTags: string[] } {
  const found = <T>(items: readonly T[], key: (item: T) => string, keys?: readonly string[]) =>
    keys === undefined ? items : items.filter(item => keys.includes(key(item)))
  const posts =
    view === 'projects'
      ? { articles: [], intersectingTags: [] }
      : filterByTags(
          found(articles, a => a.slug, matches?.posts),
          tags,
        )
  const shownProjects =
    view === 'posts' || tags.length > 0 ? [] : found(projects, p => p.name, matches?.projects)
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
