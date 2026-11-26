import { describe, expect, it } from 'vitest'
import { filterByTags, selectedTagsFrom } from './article-filter.js'

const articles = [
  { slug: 'a', tags: ['fp', 'ts'] },
  { slug: 'b', tags: ['fp', 'vim'] },
  { slug: 'c', tags: ['music'] },
  { slug: 'd' },
]

describe('selectedTagsFrom', () => {
  it('reads repeated ?tag= values and drops empty ones', () => {
    expect(selectedTagsFrom(new URLSearchParams('tag=fp&tag=&tag=ts'))).toEqual(['fp', 'ts'])
    expect(selectedTagsFrom(new URLSearchParams('other=1'))).toEqual([])
  })
})

describe('filterByTags', () => {
  it('keeps every article when nothing is selected', () => {
    const result = filterByTags(articles, [])
    expect(result.articles).toHaveLength(4)
    expect(result.intersectingTags).toEqual([])
  })

  it('ANDs the selected tags', () => {
    expect(filterByTags(articles, ['fp']).articles.map(a => a.slug)).toEqual(['a', 'b'])
    expect(filterByTags(articles, ['fp', 'vim']).articles.map(a => a.slug)).toEqual(['b'])
  })

  it('lists only the tags the filtered articles carry', () => {
    expect(filterByTags(articles, ['fp']).intersectingTags.toSorted()).toEqual(['fp', 'ts', 'vim'])
  })

  it('returns nothing, and no intersecting tags, when the selection matches no article', () => {
    expect(filterByTags(articles, ['fp', 'music'])).toEqual({ articles: [], intersectingTags: [] })
  })
})
