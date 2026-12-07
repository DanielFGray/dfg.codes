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
