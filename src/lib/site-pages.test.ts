import { describe, expect, it } from 'vitest'
import { isCurrent, sitePages, timelineView } from './site-pages.js'

const page = (label: string) => sitePages.find(p => p.label === label)!

describe('isCurrent', () => {
  it('marks a page current on its own route', () => {
    expect(isCurrent(page('About'), '/about')).toBe(true)
    expect(isCurrent(page('About'), '/projects')).toBe(false)
  })

  it('marks Blog current on an article under it', () => {
    expect(isCurrent(page('Blog'), '/blog/some-post')).toBe(true)
  })

  it('does not treat a shared prefix as a page under the route', () => {
    expect(isCurrent(page('Blog'), '/blogger')).toBe(false)
    expect(isCurrent(page('Home'), '/about')).toBe(false)
  })
})

describe('timelineView', () => {
  it('names what each timeline address shows', () => {
    expect(timelineView('/')).toBe('all')
    expect(timelineView('/blog')).toBe('posts')
    expect(timelineView('/projects')).toBe('projects')
  })

  it('is undefined for other pages, articles included', () => {
    expect(timelineView('/about')).toBeUndefined()
    expect(timelineView('/blog/some-post')).toBeUndefined()
  })
})
