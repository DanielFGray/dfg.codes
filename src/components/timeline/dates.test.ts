import { describe, expect, it } from 'vitest'
import { yearSpan } from './dates.js'

describe('yearSpan', () => {
  it('spans the earliest to the latest year, in any order', () => {
    expect(yearSpan([2020, 2016, 2026])).toBe('2016–2026')
  })

  it('names one year once when every entry falls in it', () => {
    expect(yearSpan([2026, 2026])).toBe('2026')
  })

  it('is null with no years', () => {
    expect(yearSpan([])).toBeNull()
  })
})
