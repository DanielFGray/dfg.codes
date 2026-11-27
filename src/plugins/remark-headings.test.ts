import { describe, expect, it } from 'vitest'
import type { Heading } from 'mdast'
import { unified } from 'unified'
import remarkParse from 'remark-parse'
import remarkMdx from 'remark-mdx'
import { collectHeadings } from './remark-headings'

const parse = (mdx: string) => unified().use(remarkParse).use(remarkMdx).parse(mdx)

const headingIds = (tree: ReturnType<typeof parse>) =>
  tree.children
    .filter((node): node is Heading => node.type === 'heading')
    .map(node => node.data?.hProperties?.id)

describe('collectHeadings', () => {
  it('reads inline code and link text as plain text', () => {
    const tree = parse('## The `useState` hook\n\n### See [the docs](/docs) here\n')
    expect(collectHeadings(tree)).toEqual([
      { id: 'the-usestate-hook', text: 'The useState hook', level: 2 },
      { id: 'see-the-docs-here', text: 'See the docs here', level: 3 },
    ])
  })

  it('keeps the first id plain and suffixes the repeats', () => {
    const tree = parse('## Setup\n\n### Setup\n\n## Setup-1\n\n## Setup\n')
    expect(collectHeadings(tree).map(entry => entry.id)).toEqual([
      'setup',
      'setup-1',
      'setup-1-1',
      'setup-2',
    ])
  })

  it('gives h4 an id but leaves it out of the contents', () => {
    const tree = parse('# Title\n\n## Section\n\n#### Detail\n')
    expect(collectHeadings(tree)).toEqual([{ id: 'section', text: 'Section', level: 2 }])
    expect(headingIds(tree)).toEqual([undefined, 'section', 'detail'])
  })

  it('lists headings inside a component that wraps the article', () => {
    const tree = parse('<Adventure>\n\n## Getting started\n\n</Adventure>\n')
    expect(collectHeadings(tree)).toEqual([
      { id: 'getting-started', text: 'Getting started', level: 2 },
    ])
  })
})
