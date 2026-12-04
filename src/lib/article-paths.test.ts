import { describe, expect, it } from 'vitest'
import { articlePath, legacyArticleTarget } from './article-paths.js'

const target = (path: string) => legacyArticleTarget(new URL(path, 'https://danielfgray.com'))

describe('legacyArticleTarget', () => {
  it('maps the list and an article to /blog', () => {
    expect(target('/articles')).toBe('/blog')
    expect(target('/articles/')).toBe('/blog')
    expect(target('/articles/fp-compose')).toBe('/blog/fp-compose')
  })

  it('keeps the query string', () => {
    expect(target('/articles?tag=fp&tag=ts')).toBe('/blog?tag=fp&tag=ts')
    expect(target('/articles/fp-compose?x=1')).toBe('/blog/fp-compose?x=1')
  })

  it('sends a post that moved off the site straight to its new home', () => {
    expect(target('/articles/beginning-drums')).toMatch(/^https:\/\/dfg\.rocks\/courses\//)
  })

  it('ignores other paths', () => {
    expect(target('/articlesque')).toBeUndefined()
    expect(target('/blog')).toBeUndefined()
    expect(target('/articles/a/b')).toBeUndefined()
  })
})

describe('articlePath', () => {
  it('puts articles under /blog', () => {
    expect(articlePath('fp-compose')).toBe('/blog/fp-compose')
  })
})
