import { describe, expect, it } from 'vitest'
import { filterByTags, selectedTagsFrom, tagsOf } from './tag-filter.js'

const items = [
  { slug: 'a', tags: ['fp', 'ts'] },
  { slug: 'b', tags: ['fp', 'vim'] },
  { slug: 'c', tags: ['music'] },
  { slug: 'd', tags: [] },
]
const tags = (item: (typeof items)[number]) => item.tags

describe('selectedTagsFrom', () => {
  it('reads repeated ?tag= values and drops empty ones', () => {
    expect(selectedTagsFrom(new URLSearchParams('tag=fp&tag=&tag=ts'))).toEqual(['fp', 'ts'])
    expect(selectedTagsFrom(new URLSearchParams('other=1'))).toEqual([])
  })
})

describe('tagsOf', () => {
  it('lists each tag once, sorted', () => {
    expect(tagsOf(items, tags)).toEqual(['fp', 'music', 'ts', 'vim'])
  })
})

describe('filterByTags', () => {
  it('keeps every item when nothing is selected', () => {
    const result = filterByTags(items, [], tags)
    expect(result.items).toHaveLength(4)
    expect(result.intersectingTags).toEqual([])
  })

  it('ANDs the selected tags', () => {
    expect(filterByTags(items, ['fp'], tags).items.map(a => a.slug)).toEqual(['a', 'b'])
    expect(filterByTags(items, ['fp', 'vim'], tags).items.map(a => a.slug)).toEqual(['b'])
  })

  it('lists only the tags the filtered items carry', () => {
    expect(filterByTags(items, ['fp'], tags).intersectingTags).toEqual(['fp', 'ts', 'vim'])
  })

  it('returns nothing, and no intersecting tags, when the selection matches no item', () => {
    expect(filterByTags(items, ['fp', 'music'], tags)).toEqual({ items: [], intersectingTags: [] })
  })
})
