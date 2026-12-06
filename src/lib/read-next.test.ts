import { describe, expect, it } from 'vitest'
import type { ArticleMeta } from './article-meta'
import { readNext } from './read-next'

const post = (slug: string, tags: string[], date = '2020-01-01'): ArticleMeta => ({
  slug,
  title: slug,
  date,
  tags,
  readingTime: 1,
  wordCount: 100,
})

const slugs = (posts: readonly ArticleMeta[]) => posts.map(p => p.slug)

describe('readNext', () => {
  const current = post('current', ['programming', 'react', 'vite'])

  it('puts the post sharing the most topic tags first, and leaves out the current post', () => {
    const articles = [
      current,
      post('one-tag', ['react']),
      post('two-tags', ['react', 'vite']),
      post('unrelated', ['vim']),
    ]
    expect(slugs(readNext(current, articles, []))).toEqual(['two-tags', 'one-tag'])
  })

  it('does not count programming or unfinished as a shared topic', () => {
    const articles = [current, post('broad', ['programming', 'unfinished'])]
    expect(readNext(current, articles, [])).toEqual([])
  })

  it('breaks a tie by rank, then by date', () => {
    const articles = [
      current,
      post('old', ['react'], '2019-01-01'),
      post('new', ['react'], '2021-01-01'),
      post('ranked', ['react'], '2018-01-01'),
    ]
    expect(slugs(readNext(current, articles, ['ranked']))).toEqual(['ranked', 'new', 'old'])
  })

  it('fills the list with top-ranked posts, without repeating a related one', () => {
    const articles = [
      current,
      post('related', ['vite']),
      post('top', ['vim']),
      post('second', ['bash']),
      post('third', ['linux']),
    ]
    const ranked = ['current', 'related', 'top', 'second', 'third']
    expect(slugs(readNext(current, articles, ranked))).toEqual(['related', 'top', 'second'])
  })
})
