import { Cache, Context, Duration, Effect, Exit, Layer } from "effect";

import { GitHub, GitHubError } from "./github.js";
import type { RepoInfo } from "../../src/services/projects.js";

/** The cached GitHub list, shared between the endpoint and any future callers. */
export class ProjectsCache extends Context.Service<
  ProjectsCache,
  {
    readonly get: Effect.Effect<readonly RepoInfo[], GitHubError>;
    readonly refresh: Effect.Effect<void, GitHubError>;
  }
>()("dfg.codes/cache/ProjectsCache", {
  make: Effect.gen(function* () {
    const github = yield* GitHub;
    const cache = yield* Cache.makeWith(() => github.fetchRepos, {
      capacity: 1,
      timeToLive: (exit) => (Exit.isFailure(exit) ? Duration.seconds(30) : Duration.minutes(30)),
    });

    return {
      get: Cache.get(cache, "repos"),
      refresh: Cache.refresh(cache, "repos").pipe(Effect.asVoid),
    };
  }),
}) {
  static readonly layer = Layer.effect(this, this.make).pipe(Layer.provide(GitHub.layer));
}
