import { describe, expect, it } from 'vitest'
import type { ProjectEncoded } from '#~/services/projects.js'
import type { ArticleMeta } from '#~/lib/articles.js'
import { projectEntries, shownEntries, timelineYears, type Entry } from './entries.js'

const project = (fields: Partial<ProjectEncoded>): ProjectEncoded => ({
  name: 'tool',
  description: 'A tool.',
  category: 'dev-tools',
  stars: null,
  language: null,
  liveUrl: null,
  repoUrl: 'https://github.com/example/tool',
  tags: [],
  createdAt: '2020-03-01T00:00:00.000Z',
  ...fields,
})

const post = (date: string): Entry => ({
  kind: 'post',
  date,
  article: { slug: date, title: date, date, readingTime: 1, wordCount: 100 },
})

describe('projectEntries', () => {
  it('has no rows for a project without a creation date', () => {
    expect(projectEntries(project({ createdAt: null }))).toEqual([])
  })

  it('has one row, at the creation date', () => {
    const tool = project({})
    expect(projectEntries(tool)).toEqual([
      { kind: 'project', date: '2020-03-01T00:00:00.000Z', project: tool },
    ])
  })
})

describe('timelineYears', () => {
  it('orders years and their rows newest first, leaving out years with none', () => {
    const blocks = timelineYears([post('2020-01-05'), post('2023-02-01'), post('2020-09-01')])
    expect(blocks).toEqual([
      { year: 2023, entries: [post('2023-02-01')] },
      { year: 2020, entries: [post('2020-09-01'), post('2020-01-05')] },
    ])
  })

  it('is empty with no rows', () => {
    expect(timelineYears([])).toEqual([])
  })
})

describe('shownEntries', () => {
  const article = (slug: string, tags: string[]): ArticleMeta => ({
    slug,
    title: slug,
    date: '2021-01-01',
    readingTime: 1,
    wordCount: 100,
    tags,
  })
  const articles = [article('sql-post', ['sql']), article('vim-post', ['vim'])]
  const projects = [project({ name: 'tool', tags: ['sql', 'cli'] })]
  const shown = (view: 'all' | 'posts' | 'projects', tags: string[] = []) =>
    shownEntries(articles, projects, { view, tags, matches: null }).entries.map(e =>
      e.kind === 'post' ? e.article.slug : e.project.name,
    )

  it('shows each view its own kinds', () => {
    expect(shown('all').toSorted()).toEqual(['sql-post', 'tool', 'vim-post'])
    expect(shown('posts').toSorted()).toEqual(['sql-post', 'vim-post'])
    expect(shown('projects')).toEqual(['tool'])
  })

  it('keeps only what the search matched, and combines it with the tags', () => {
    const matches = { posts: ['sql-post'], projects: [] }
    const found = (view: 'all' | 'projects', tags: string[] = []) =>
      shownEntries(articles, projects, { view, tags, matches }).entries.map(e => e.kind)
    expect(found('all')).toEqual(['post'])
    expect(found('projects')).toEqual([])
    expect(found('all', ['vim'])).toEqual([])
  })

  it('keeps the rows of either kind that carry every selected tag', () => {
    expect(shown('all', ['sql']).toSorted()).toEqual(['sql-post', 'tool'])
    expect(shown('all', ['sql', 'cli'])).toEqual(['tool'])
    expect(shown('posts', ['sql'])).toEqual(['sql-post'])
    expect(shown('projects', ['vim'])).toEqual([])
  })

  it("offers the tags of the view's kinds, whatever the filters", () => {
    const tags = (view: 'all' | 'posts' | 'projects', selected: string[] = []) =>
      shownEntries(articles, projects, { view, tags: selected, matches: null }).tags
    expect(tags('all')).toEqual(['cli', 'sql', 'vim'])
    expect(tags('posts')).toEqual(['sql', 'vim'])
    expect(tags('projects')).toEqual(['cli', 'sql'])
    expect(tags('all', ['cli'])).toEqual(['cli', 'sql', 'vim'])
  })
})
