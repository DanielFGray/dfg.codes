import { describe, expect, it } from 'vitest'
import type { ProjectEncoded } from '#~/services/projects.js'
import type { ArticleMeta } from '#~/lib/articles.js'
import {
  foldProjectRuns,
  runNames,
  shownEntries,
  timelineYears,
  type Entry,
  type ProjectEntry,
} from './entries.js'

const project = (fields: Partial<ProjectEncoded>): ProjectEncoded => ({
  name: 'tool',
  description: 'A tool.',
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

const tool = (name: string, date: string): ProjectEntry => ({
  kind: 'project',
  date,
  project: project({ name, createdAt: date }),
})
const run = (key: string, ...projects: ProjectEntry[]) => ({ kind: 'run', key, projects })

const names = (count: number) =>
  runNames({
    kind: 'run',
    key: 'run',
    projects: [
      tool('p1', '2020-01-01'),
      ...Array.from({ length: count - 1 }, (_, i) => tool(`p${i + 2}`, '2020-01-01')),
    ],
  })

describe('foldProjectRuns', () => {
  it('folds each run of projects between posts into one row, a run of one too', () => {
    expect(
      foldProjectRuns(2020, [
        tool('newest', '2020-12-01'),
        tool('newer', '2020-11-01'),
        post('2020-10-01'),
        tool('lone', '2020-09-01'),
        post('2020-08-01'),
        post('2020-07-01'),
        tool('oldest', '2020-06-01'),
      ]),
    ).toEqual([
      run('run:2020:top', tool('newest', '2020-12-01'), tool('newer', '2020-11-01')),
      post('2020-10-01'),
      run('run:2020:after:2020-10-01', tool('lone', '2020-09-01')),
      post('2020-08-01'),
      post('2020-07-01'),
      run('run:2020:after:2020-07-01', tool('oldest', '2020-06-01')),
    ])
  })

  it('keeps a run its key when a project joins it', () => {
    const before = foldProjectRuns(2020, [post('2020-10-01'), tool('a', '2020-05-01')])
    const after = foldProjectRuns(2020, [
      post('2020-10-01'),
      tool('joined', '2020-06-01'),
      tool('a', '2020-05-01'),
    ])
    expect(after.map(row => row.kind === 'run' && row.key)).toEqual(
      before.map(row => row.kind === 'run' && row.key),
    )
  })

  it('names the first four projects, then how many more', () => {
    expect(names(1)).toBe('p1')
    expect(names(4)).toBe('p1, p2, p3, p4')
    expect(names(11)).toBe('p1, p2, p3, p4 and 7 more')
  })
})
