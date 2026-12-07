import { Effect, FileSystem, Path, Schema } from 'effect'

import { readArticleMeta, splitFrontmatter } from '../../src/plugins/article-meta.ts'

/** One post as the search index stores it (`hidden.replace_posts`). */
export type PostDocument = {
  readonly slug: string
  readonly title: string
  readonly description: string | null
  readonly tags: readonly string[]
  readonly published_on: string
  readonly body: string
}

/** A post file whose frontmatter breaks the contract in `src/lib/article-meta.ts`. */
export class PostUnreadable extends Schema.TaggedError<
  PostUnreadable,
  { readonly brand: unique symbol }
>()('PostUnreadable', { file: Schema.String, cause: Schema.Defect() }) {}

/** `import name from './examples/x.js?raw'`: a post that shows a file's text. */
const rawImport = /^import\s+\w+\s+from\s+['"](\.[^'"]+)\?raw['"];?[ \t]*$/gm

/**
 * Every post in `contentDirectory`, as the search index stores it. The body is the MDX after
 * the frontmatter, followed by the text of each file the post imports with `?raw`, since
 * that text is shown on the page.
 */
export const readPosts = Effect.fn('readPosts')(function* (contentDirectory: string) {
  const fileSystem = yield* FileSystem.FileSystem
  const path = yield* Path.Path
  const files = (yield* fileSystem.readDirectory(contentDirectory))
    .filter(file => file.endsWith('.mdx'))
    .toSorted()

  return yield* Effect.forEach(files, file =>
    Effect.gen(function* () {
      const raw = yield* fileSystem.readFileString(path.join(contentDirectory, file))
      const meta = yield* Effect.try({
        try: () => readArticleMeta(file, raw),
        catch: cause => new PostUnreadable({ file, cause }),
      })
      const { body } = splitFrontmatter(raw)
      const shown = yield* Effect.forEach(body.matchAll(rawImport), ([, relative]) =>
        fileSystem.readFileString(path.resolve(contentDirectory, relative)),
      )
      return {
        slug: meta.slug,
        title: meta.title,
        description: meta.description ?? null,
        tags: meta.tags ?? [],
        published_on: meta.date,
        body: [body, ...shown].join('\n'),
      } satisfies PostDocument
    }),
  )
})
