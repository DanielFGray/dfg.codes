import { describe, expect, it } from 'vitest'
import type { ProjectEncoded } from '#~/services/projects.js'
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
  ...fields,
})

const post = (date: string, title = date): Entry => ({ kind: 'post', date, title, slug: title })

describe('projectEntries', () => {
  it('has no rows for a project without a creation date', () => {
    expect(projectEntries(project({ createdAt: null }))).toEqual([])
  })

  it('has one row, at the creation date, with the description', () => {
    expect(projectEntries(project({}))).toEqual([
      {
        kind: 'started',
        date: '2020-03-01T00:00:00.000Z',
        title: 'tool',
        href: 'https://github.com/example/tool',
        detail: 'A tool.',
      },
    ])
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
