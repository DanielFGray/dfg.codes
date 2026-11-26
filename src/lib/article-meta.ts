import { Schema } from 'effect'

/**
 * The metadata contract for an article. The `article-meta` Vite plugin validates each
 * MDX file's frontmatter against `Frontmatter` and emits `ArticleMeta` records through
 * the `virtual:article-meta` module.
 */
export const Frontmatter = Schema.Struct({
  title: Schema.String,
  date: Schema.String,
  description: Schema.optionalKey(Schema.String),
  tags: Schema.optionalKey(Schema.Array(Schema.String)),
  category: Schema.optionalKey(Schema.String),
})

export const ArticleMeta = Schema.Struct({
  ...Frontmatter.fields,
  slug: Schema.String,
  readingTime: Schema.Finite,
  wordCount: Schema.Finite,
})
export type ArticleMeta = typeof ArticleMeta.Type
