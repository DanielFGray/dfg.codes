import { OwnerPool } from '@danielfgray/stompbox/visitor'
import { Cache, Context, Duration, Effect, Exit, Layer } from 'effect'

import type { Project } from '../../src/services/projects.js'
import { replaceProjects } from '../search/write.js'
import { GitHub, GitHubError } from './github.js'
import { mergeProjects } from './merge.js'

/**
 * The project list: the registry merged with GitHub's data, cached for 30 minutes (30
 * seconds after a failure). Each fetch also replaces the projects in the search index. A
 * failed index write is logged and the list still served, since the page does not need it.
 */
export class ProjectsCache extends Context.Service<
  ProjectsCache,
  { readonly get: Effect.Effect<readonly Project[], GitHubError> }
>()('dfg.codes/cache/ProjectsCache', {
  make: Effect.gen(function* () {
    const github = yield* GitHub
    const owner = yield* OwnerPool
    const indexed = (projects: readonly Project[]) =>
      replaceProjects(projects).pipe(
        Effect.provideService(OwnerPool, owner),
        Effect.catchCause(cause => Effect.logWarning('project search index not replaced', cause)),
      )
    const cache = yield* Cache.makeWith(
      () => github.fetchRepos.pipe(Effect.map(mergeProjects), Effect.tap(indexed)),
      {
        capacity: 1,
        timeToLive: exit => (Exit.isFailure(exit) ? Duration.seconds(30) : Duration.minutes(30)),
      },
    )

    return { get: Cache.get(cache, 'projects') }
  }),
}) {
  static readonly layer = Layer.effect(this, this.make).pipe(Layer.provide(GitHub.layer))
}
