import { Effect, Layer, Path } from 'effect'

import { ProjectsCache } from '../projects/cache.js'
import { readPosts } from './posts.js'
import { replacePosts } from './write.js'

/**
 * Fills the search index when the site starts: every post from the MDX files now, and the
 * projects as soon as the project cache's first fetch lands (the cache replaces them each
 * time the list changes after that). A post that cannot be read stops the start, as it would have
 * stopped the build.
 */
export const SearchIndexLive = Layer.effectDiscard(
  Effect.gen(function* () {
    const path = yield* Path.Path
    const here = yield* path.fromFileUrl(new URL('.', import.meta.url))
    const posts = yield* readPosts(path.resolve(here, '../../src/content'))
    yield* replacePosts(posts)
    yield* Effect.logInfo(`search index holds ${posts.length} posts`)

    const projects = yield* ProjectsCache
    yield* Effect.forkScoped(Effect.ignore(projects.get))
  }),
)
