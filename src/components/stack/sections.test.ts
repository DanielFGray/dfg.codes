import { describe, expect, it } from 'vitest'
import { isCurrent, sections } from './sections.js'

const section = (label: string) => sections.find(s => s.label === label)!

describe('isCurrent', () => {
  it('marks a section current on its own route', () => {
    expect(isCurrent(section('About'), '/about')).toBe(true)
    expect(isCurrent(section('About'), '/uses')).toBe(false)
  })

  it('marks Blog current on an article under it', () => {
    expect(isCurrent(section('Blog'), '/blog/some-post')).toBe(true)
  })

  it('does not treat a shared prefix as a page under the route', () => {
    expect(isCurrent(section('Blog'), '/blogger')).toBe(false)
    expect(isCurrent(section('Start'), '/about')).toBe(false)
  })
})
