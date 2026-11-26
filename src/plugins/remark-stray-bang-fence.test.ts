import { describe, expect, it } from 'vitest'
import { unified } from 'unified'
import remarkParse from 'remark-parse'
import remarkMdx from 'remark-mdx'
import { findStrayBangFences } from './remark-stray-bang-fence'

const parse = (mdx: string) => unified().use(remarkParse).use(remarkMdx).parse(mdx)

describe('findStrayBangFences', () => {
  it('accepts a lone-! fence inside a hoisting component and a plain fence outside', () => {
    const tree = parse(`
<Scrollycoding>

## !!steps First

\`\`\`js ! server.mjs
const a = 1
\`\`\`

</Scrollycoding>

\`\`\`js server.mjs
const b = 2
\`\`\`
`)
    expect(findStrayBangFences(tree)).toEqual([])
  })

  it('reports a lone-! fence outside every hoisting component with its line', () => {
    const tree = parse(`# Title

\`\`\`js ! server.mjs
const a = 1
\`\`\`
`)
    expect(findStrayBangFences(tree)).toEqual([{ info: 'js ! server.mjs', line: 3, column: 1 }])
  })
})
