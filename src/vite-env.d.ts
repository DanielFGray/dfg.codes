/// <reference types="vite/client" />
// Types `data.hProperties` on mdast nodes, which remark-headings writes and the MDX
// compiler copies onto the rendered element.
/// <reference types="mdast-util-to-hast" />

declare module 'virtual:article-meta' {
  const articles: readonly import('./lib/article-meta').ArticleMeta[]
  export default articles
}

declare module '*.mdx' {
  import type { ComponentType } from 'react'

  export const frontmatter: {
    title?: string
    date?: string
    description?: string
    tags?: string[]
    category?: string
  }

  export const headings: readonly import('./lib/article-meta').TocEntry[]

  const MDXComponent: ComponentType<{
    components?: Record<string, ComponentType<unknown>>
  }>
  export default MDXComponent
}
