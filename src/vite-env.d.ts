/// <reference types="vite/client" />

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

  const MDXComponent: ComponentType<{
    components?: Record<string, ComponentType<unknown>>
  }>
  export default MDXComponent
}
