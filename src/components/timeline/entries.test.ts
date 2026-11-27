import { describe, expect, it } from 'vitest'
import type { ProjectEncoded } from '#src/services/projects.js'
import { projectEntries, timelineYears, type Entry } from './entries.js'

const project = (fields: Partial<ProjectEncoded>): ProjectEncoded => ({
  name: 'tool',
  description: 'A tool.',
  category: 'dev-tools',
  stars: null,
  language: null,
  liveUrl: null,
  repoUrl: 'https://github.com/example/tool',
  createdAt: '2020-03-01T00:00:00.000Z',
  pushedAt: null,
  ...fields,
})

const post = (date: string, title = date): Entry => ({ kind: 'post', date, title, slug: title })

describe('projectEntries', () => {
  it('has no rows for a project without a creation date', () => {
    expect(projectEntries(project({ createdAt: null, pushedAt: null }))).toEqual([])
  })

  it('adds a "worked on" row when the last push falls in a later year', () => {
    const rows = projectEntries(project({ pushedAt: '2024-06-10T00:00:00.000Z' }))
    expect(rows.map(r => [r.kind, r.date.slice(0, 10)])).toEqual([
      ['started', '2020-03-01'],
      ['worked', '2024-06-10'],
    ])
  })

  it('folds a push in the start year into the start row', () => {
    const rows = projectEntries(project({ pushedAt: '2020-11-20T00:00:00.000Z' }))
    expect(rows).toHaveLength(1)
    expect(rows[0]?.detail).toBe('A tool. · last worked on Nov 20')
  })

  it('links the live site before the repository', () => {
    const [row] = projectEntries(project({ liveUrl: 'https://tool.example.com' }))
    expect(row?.kind === 'started' && row.href).toBe('https://tool.example.com')
  })
})

describe('timelineYears', () => {
  it('orders years and their rows newest first', () => {
    const blocks = timelineYears([post('2020-01-05'), post('2021-02-01'), post('2020-09-01')])
    expect(blocks).toEqual([
      { kind: 'year', year: 2021, entries: [post('2021-02-01')] },
      { kind: 'year', year: 2020, entries: [post('2020-09-01'), post('2020-01-05')] },
    ])
  })

  it('collapses a run of empty years into one gap', () => {
    const blocks = timelineYears([post('2025-01-01'), post('2021-01-01')])
    expect(blocks.map(b => (b.kind === 'gap' ? `gap ${b.from}-${b.to}` : b.year))).toEqual([
      2025,
      'gap 2024-2022',
      2021,
    ])
  })

  it('is empty with no rows', () => {
    expect(timelineYears([])).toEqual([])
  })
})
