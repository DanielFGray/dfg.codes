import { describe, expect, it } from 'vitest'
import { readArticleMeta } from './article-meta'

describe('readArticleMeta', () => {
  it('keeps a comma inside a quoted flow-sequence tag', () => {
    const meta = readArticleMeta(
      'a.mdx',
      `---\ntitle: A\ndate: '2020-01-02'\ntags: [one, "two, three"]\n---\n\nBody text.\n`,
    )
    expect(meta.tags).toEqual(['one', 'two, three'])
    expect(meta.slug).toBe('a')
  })

  it('counts words in the body only, not the frontmatter, imports, code or tags', () => {
    const raw = `---\ntitle: A\ndate: '2020-01-02'\n---\nimport X from './x'\n\none two three\n\n\`\`\`js\nignored code here\n\`\`\`\n\n<X>four</X>\n`
    expect(readArticleMeta('a.mdx', raw)).toMatchObject({ wordCount: 4, readingTime: 1 })
  })

  it('names the file when a required field is missing', () => {
    expect(() => readArticleMeta('bad.mdx', `---\ntitle: A\n---\nBody`)).toThrow(
      /src\/content\/bad\.mdx/,
    )
  })
})
