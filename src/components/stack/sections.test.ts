import { describe, expect, it } from 'vitest'
import { isCurrent, sections } from './sections.js'

const section = (label: string) => sections.find(s => s.label === label)!

describe('isCurrent', () => {
  it('marks a section current on its own route', () => {
    expect(isCurrent(section('About'), '/about')).toBe(true)
    expect(isCurrent(section('About'), '/uses')).toBe(false)
  })

  it('marks Blog current on the article index and on an article', () => {
    expect(isCurrent(section('Blog'), '/articles')).toBe(true)
    expect(isCurrent(section('Blog'), '/articles/some-post')).toBe(true)
  })

  it('does not treat a shared prefix as a covered path', () => {
    expect(isCurrent(section('Blog'), '/articlesque')).toBe(false)
    expect(isCurrent(section('Start'), '/about')).toBe(false)
  })
})
