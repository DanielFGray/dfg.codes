import { Effect, Schema } from 'effect'

import type { DiscussionClient } from './discussion.server.js'
import { ProjectList, type ProjectEncoded } from '#~/services/projects.js'

const Projects = Schema.NullOr(ProjectList)

/**
 * The project list, encoded for loader data: the router serialises it, which a schema class
 * instance would not survive. Null when GitHub or the API could not answer, so the page can
 * say so instead of failing.
 */
export const loadProjects = (api: DiscussionClient): Promise<readonly ProjectEncoded[] | null> =>
  api.getProjects().pipe(
    Effect.flatMap(Schema.encodeEffect(Projects)),
    Effect.catchCause(cause =>
      Effect.as(Effect.logWarning('project list unavailable', cause), null),
    ),
    Effect.runPromise,
  )
