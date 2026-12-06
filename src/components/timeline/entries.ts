// The timeline's rows, derived from the article and project lists. Nothing here touches
// the DOM, so the grouping rules are unit-tested on their own.
import type { ArticleMeta } from '#~/lib/articles.js'
import type { ProjectEncoded } from '#~/services/projects.js'
import { yearOf } from './dates.js'

export type Kind = Entry['kind']

/** One row. `date` is an ISO date or date-time; rows sort by it as text. */
export type Entry =
  | { kind: 'post'; date: string; title: string; slug: string; detail?: string }
  | {
      kind: 'started'
      date: string
      title: string
      /** The live site, else the repository. */
      href: string | null
      detail?: string
    }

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
    ...articles.map((a): Entry => ({
      kind: 'post',
      date: a.date,
      title: a.title,
      slug: a.slug,
      detail: a.tags?.slice(0, 3).join(', '),
    })),
    ...projects.flatMap(projectEntries),
  ]
}

/**
 * A project's row, at its repository's creation date. A project with no creation date (no
 * public repository) has no row; the Projects page still lists it.
 */
export function projectEntries(project: ProjectEncoded): Entry[] {
  if (project.createdAt === null) return []
  return [
    {
      kind: 'started',
      date: project.createdAt,
      title: project.name,
      href: project.liveUrl ?? project.repoUrl,
      detail: project.description ?? undefined,
    },
  ]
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
