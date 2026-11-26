import { Effect, ManagedRuntime, Schema } from "effect";

import { mergeProjects } from "../../server/projects/merge.js";
import { ProjectsCacheLive } from "../../server/projects/cache.js";
import { ProjectList, type ProjectEncoded, ProjectsCache } from "#src/services/projects.js";

// One runtime for the page server process, so the GitHub cache is created once and
// shared by every request.
const runtime = ManagedRuntime.make(ProjectsCacheLive);

/**
 * The project list: the registry merged with the cached GitHub data, encoded to the
 * schema's external representation. Resolves to null when GitHub could not answer, so
 * the page can say so instead of failing.
 */
export function loadProjects(): Promise<readonly ProjectEncoded[] | null> {
  return ProjectsCache.pipe(
    Effect.flatMap((cache) => cache.get),
    // The router serialises loader data, which a schema class instance would not survive.
    Effect.flatMap((repos) => Schema.encodeEffect(ProjectList)(mergeProjects(repos))),
    // Only a GitHub failure degrades to null. Encoding data that was decoded a moment ago
    // cannot fail unless the schema is wrong, so that error fails the request instead.
    Effect.catchTag("GitHubError", (error) =>
      Effect.logWarning("project list unavailable", error).pipe(Effect.as(null)),
    ),
    runtime.runPromise,
  );
}
