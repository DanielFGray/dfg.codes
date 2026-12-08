import { describe, expect, it } from 'vitest'
import { formatDayRange, yearSpan } from './dates.js'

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

describe('formatDayRange', () => {
  it('runs from the oldest day to the newest', () => {
    expect(formatDayRange('2020-04-02T10:00:00Z', '2020-11-09')).toBe('Apr 2 – Nov 9')
  })

  it('names one day once when both fall on it', () => {
    expect(formatDayRange('2020-04-02T01:00:00Z', '2020-04-02T23:00:00Z')).toBe('Apr 2')
  })
})
