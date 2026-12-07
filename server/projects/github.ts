import { Config, Context, Effect, Layer, Option, Redacted, Schema } from 'effect'
import { HttpClientRequest } from 'effect/http'

import { Project } from '../../src/services/projects.js'
import { GitHubHttpClient } from '../discussion/auth.js'

/** GitHub could not answer the projects list. The cache retries after 30 seconds. */
export class GitHubError extends Schema.TaggedError<
  GitHubError,
  {
    readonly brand: unique symbol
  }
>()('GitHubError', { message: Schema.String }) {}

const GitHubUser = 'DanielFGray'

/** GitHub's largest page. A page shorter than this is the last one. */
const PageSize = 100

/** A GitHub repository as the REST API lists it: the fields the site reads. */
const Repo = Schema.Struct({
  name: Schema.String,
  description: Schema.NullOr(Schema.String),
  topics: Schema.Array(Schema.String),
  html_url: Schema.String,
  homepage: Schema.NullOr(Schema.String),
  fork: Schema.Boolean,
  archived: Schema.Boolean,
  created_at: Schema.DateTimeUtcFromString,
})

/** The REST endpoint works without a token, but a token raises the rate limit. */
const baseHeaders = (token: Option.Option<Redacted.Redacted>) => ({
  Accept: 'application/vnd.github+json',
  'User-Agent': 'dfg.codes',
  ...Option.match(token, {
    onNone: () => ({}),
    onSome: value => ({ Authorization: `Bearer ${Redacted.value(value)}` }),
  }),
})

/** Fail with a clean `GitHubError`, logging the real cause it came from. */
const toGitHubError = (message: string) => (cause: unknown) =>
  Effect.logWarning(message, cause).pipe(Effect.andThen(Effect.fail(new GitHubError({ message }))))

const failed = (message: string) => Effect.fail(new GitHubError({ message }))

const readStatus = (response: { readonly status: number }) =>
  response.status === 200 ? Effect.void : failed(`GitHub responded ${response.status}`)

export class GitHub extends Context.Service<
  GitHub,
  {
    /**
     * Every public repository of the site's owner that is neither a fork nor archived, as
     * a project. The owner hides a repository from the site by archiving it.
     */
    readonly fetchProjects: Effect.Effect<readonly Project[], GitHubError>
  }
>()('dfg.codes/github', {
  make: Effect.gen(function* () {
    const token = yield* Config.Redacted('GITHUB_TOKEN').pipe(Config.option)
    const http = yield* GitHubHttpClient

    const fetchPage = (page: number) =>
      Effect.gen(function* () {
        const response = yield* http
          .execute(
            HttpClientRequest.get(
              `https://api.github.com/users/${GitHubUser}/repos?type=public&per_page=${PageSize}&page=${page}`,
            ).pipe(HttpClientRequest.setHeaders(baseHeaders(token))),
          )
          .pipe(Effect.catch(toGitHubError('GitHub REST fetch failed')))
        yield* readStatus(response)
        const json = yield* response.json.pipe(
          Effect.catch(toGitHubError('GitHub REST body failed')),
        )
        return yield* Schema.decodeUnknownEffect(Schema.Array(Repo))(json).pipe(
          Effect.catch(toGitHubError('GitHub REST decode failed')),
        )
      })

    const fetchProjects = Effect.gen(function* () {
      const repos: (typeof Repo.Type)[] = []
      for (let page = 1; ; page++) {
        const batch = yield* fetchPage(page)
        repos.push(...batch)
        if (batch.length < PageSize) break
      }
      return repos
        .filter(repo => !repo.fork && !repo.archived)
        .map(
          repo =>
            new Project({
              name: repo.name,
              description: repo.description,
              // GitHub keeps an emptied homepage as an empty string.
              liveUrl: repo.homepage || null,
              repoUrl: repo.html_url,
              tags: repo.topics,
              createdAt: repo.created_at,
            }),
        )
    }).pipe(Effect.withSpan('GitHub.fetchProjects'))

    return { fetchProjects }
  }),
}) {
  static readonly layer = Layer.effect(this, this.make)
}
