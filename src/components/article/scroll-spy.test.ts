import { describe, expect, it } from 'vitest'
import { activeHeading } from './scroll-spy.js'

describe('activeHeading', () => {
  const headings = [
    { id: 'intro', top: -400 },
    { id: 'setup', top: 120 },
    { id: 'usage', top: 900 },
  ]

  it('picks the last heading at or above the line', () => {
    expect(activeHeading(headings, 200, false)).toBe('setup')
    expect(activeHeading(headings, 120, false)).toBe('setup')
  })

  it('keeps the previous heading until the next one reaches the line', () => {
    expect(activeHeading(headings, 119, false)).toBe('intro')
  })

  it('is undefined above the first heading', () => {
    const below = headings.map(h => ({ ...h, top: h.top + 1000 }))
    expect(activeHeading(below, 200, false)).toBeUndefined()
  })

  it('picks the last heading at the bottom of the page, even below the line', () => {
    expect(activeHeading(headings, 200, true)).toBe('usage')
  })

  it('is undefined with no headings', () => {
    expect(activeHeading([], 200, true)).toBeUndefined()
  })
})
