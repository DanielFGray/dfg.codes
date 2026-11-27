// The timeline's rows, derived from the article and project lists. Nothing here touches
// the DOM, so the grouping rules are unit-tested on their own.
import type { ArticleMeta } from '#src/lib/articles.js'
import type { ProjectEncoded } from '#src/services/projects.js'
import { formatMonthDay, yearOf } from './dates.js'

export type Kind = 'post' | 'started' | 'worked'

/** One row. `date` is an ISO date or date-time; rows sort by it as text. */
export type Entry =
  | { kind: 'post'; date: string; title: string; slug: string; detail?: string }
  | {
      kind: 'started' | 'worked'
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

/** Every row: each post at its date, and each project's rows (see `projectEntries`). */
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
 * A project's rows: "started" at its creation date, and "worked on" at its last push when
 * that falls in a later year. A push in the start's year folds into the start row's detail,
 * so a busy year lists each project once. A project with no creation date (no public
 * repository) has no rows; the Projects page still lists it.
 */
export function projectEntries(project: ProjectEncoded): Entry[] {
  const { createdAt, pushedAt } = project
  if (createdAt === null) return []
  const href = project.liveUrl ?? project.repoUrl
  const sameYear = pushedAt !== null && yearOf(pushedAt) === yearOf(createdAt)
  const laterDay = sameYear && pushedAt.slice(0, 10) !== createdAt.slice(0, 10)
  const detail = [
    project.description,
    laterDay ? `last worked on ${formatMonthDay(pushedAt)}` : null,
  ]
    .filter(Boolean)
    .join(' · ')
  const started: Entry = { kind: 'started', date: createdAt, title: project.name, href, detail }
  if (pushedAt === null || sameYear) return [started]
  return [started, { kind: 'worked', date: pushedAt, title: project.name, href }]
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
