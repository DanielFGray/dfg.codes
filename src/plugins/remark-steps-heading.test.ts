import { describe, expect, it } from 'vitest'
import { unified } from 'unified'
import remarkFrontmatter from 'remark-frontmatter'
import remarkMdx from 'remark-mdx'
import remarkParse from 'remark-parse'
import { findMalformedStepsHeadings } from './remark-steps-heading'

const parse = (mdx: string) =>
  unified().use(remarkParse).use(remarkFrontmatter).use(remarkMdx).parse(mdx)

describe('findMalformedStepsHeadings', () => {
  it('reports a block heading with inline code, with its line', () => {
    const tree = parse(`Intro

## !!steps Call \`app.get()\` for the route
`)
    expect(findMalformedStepsHeadings(tree)).toEqual([
      { text: '!!steps Call app.get() for the route', nodeType: 'inlineCode', line: 3, column: 1 },
    ])
  })

  it('reports a block heading with emphasis after its first text node', () => {
    const tree = parse(`## !Step with *emphasis*\n`)
    expect(findMalformedStepsHeadings(tree)).toEqual([
      { text: '!Step with emphasis', nodeType: 'emphasis', line: 1, column: 1 },
    ])
  })

  it('passes a block heading whose title is plain text', () => {
    const tree = parse(`## !!steps Plain title\n`)
    expect(findMalformedStepsHeadings(tree)).toEqual([])
  })

  it('passes a heading that starts with inline code, because Code Hike does not treat it as a block heading', () => {
    const tree = parse(`## \`app\` is not a block heading\n`)
    expect(findMalformedStepsHeadings(tree)).toEqual([])
  })

  it('passes every article in src/content', () => {
    // The same glob shape articles.ts uses, so the sweep covers every article the site builds.
    const articles = import.meta.glob<string>('../content/**/*.mdx', {
      query: '?raw',
      import: 'default',
      eager: true,
    })
    const paths = Object.keys(articles)
    expect(paths.length).toBeGreaterThan(0)

    const failures = paths.flatMap(path => {
      const tree = parse(articles[path] ?? '')
      return findMalformedStepsHeadings(tree).map(
        ({ line, nodeType }) => `${path}:${line} (${nodeType})`,
      )
    })
    expect(failures).toEqual([])
  })
})
