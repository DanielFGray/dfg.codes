import { Config, Context, Effect, Layer, Option, Redacted, Schema } from 'effect'
import { FetchHttpClient, HttpClient, HttpClientRequest } from 'effect/http'

import { RepoInfo, type RepoInfo as RepoInfoType } from '../../src/services/projects.js'

/** GitHub could not answer the projects list. The cache retries after 30 seconds. */
export class GitHubError extends Schema.TaggedError<
  GitHubError,
  {
    readonly brand: unique symbol
  }
>()('GitHubError', { message: Schema.String }) {}

const GitHubUser = 'DanielFGray'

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

const GraphqlReposResponse = Schema.Struct({
  data: Schema.Struct({
    user: Schema.Struct({
      repositories: Schema.Struct({
        nodes: Schema.Array(
          Schema.Struct({
            name: Schema.String,
            description: Schema.NullOr(Schema.String),
            stargazerCount: Schema.Finite,
            primaryLanguage: Schema.NullOr(Schema.Struct({ name: Schema.String })),
            repositoryTopics: Schema.Struct({
              nodes: Schema.Array(Schema.Struct({ topic: Schema.Struct({ name: Schema.String }) })),
            }),
            url: Schema.String,
            homepageUrl: Schema.NullOr(Schema.String),
            isFork: Schema.Boolean,
            isArchived: Schema.Boolean,
            createdAt: Schema.DateTimeUtcFromString,
            pushedAt: Schema.NullOr(Schema.DateTimeUtcFromString),
          }),
        ),
      }),
    }),
  }),
})

const ReposQuery = `
  query Repos {
    user(login: "${GitHubUser}") {
      repositories(
        first: 100
        ownerAffiliations: OWNER
        isFork: false
        isArchived: false
        orderBy: { field: STARGAZERS, direction: DESC }
      ) {
        nodes {
          name
          description
          stargazerCount
          primaryLanguage { name }
          repositoryTopics(first: 10) { nodes { topic { name } } }
          url
          homepageUrl
          isFork
          isArchived
          pushedAt
          createdAt
        }
      }
    }
  }
`

export class GitHub extends Context.Service<
  GitHub,
  {
    readonly fetchRepos: Effect.Effect<readonly RepoInfoType[], GitHubError>
    readonly fetchReposGraphql: Effect.Effect<readonly RepoInfoType[], GitHubError>
  }
>()('dfg.codes/github', {
  make: Effect.gen(function* () {
    const token = yield* Config.Redacted('GITHUB_TOKEN').pipe(Config.option)
    const http = yield* HttpClient.HttpClient

    const fetchRepos = Effect.gen(function* () {
      const response = yield* http
        .execute(
          HttpClientRequest.get(
            `https://api.github.com/users/${GitHubUser}/repos?per_page=100&type=public`,
          ).pipe(HttpClientRequest.setHeaders(baseHeaders(token))),
        )
        .pipe(Effect.catch(toGitHubError('GitHub REST fetch failed')))

      yield* readStatus(response)
      const json = yield* response.json.pipe(Effect.catch(toGitHubError('GitHub REST body failed')))
      const repos = yield* Schema.decodeUnknownEffect(Schema.Array(RepoInfo))(json).pipe(
        Effect.catch(toGitHubError('GitHub REST decode failed')),
      )

      return repos
        .filter(repo => !repo.fork && !repo.archived)
        .toSorted((a, b) => b.stargazers_count - a.stargazers_count)
    }).pipe(Effect.withSpan('GitHub.fetchRepos'))

    const fetchReposGraphql = Effect.gen(function* () {
      yield* Effect.fromOption(
        token,
        () => new GitHubError({ message: 'GitHub GraphQL requires GITHUB_TOKEN' }),
      )

      const response = yield* http
        .execute(
          HttpClientRequest.post('https://api.github.com/graphql').pipe(
            HttpClientRequest.setHeaders({
              ...baseHeaders(token),
              'Content-Type': 'application/json',
            }),
            HttpClientRequest.bodyJsonUnsafe({ query: ReposQuery }),
          ),
        )
        .pipe(Effect.catch(toGitHubError('GitHub GraphQL fetch failed')))

      yield* readStatus(response)
      const json = yield* response.json.pipe(
        Effect.catch(toGitHubError('GitHub GraphQL body failed')),
      )
      const decoded = yield* Schema.decodeUnknownEffect(GraphqlReposResponse)(json).pipe(
        Effect.catch(toGitHubError('GitHub GraphQL decode failed')),
      )

      return decoded.data.user.repositories.nodes.map(node => ({
        name: node.name,
        description: node.description,
        stargazers_count: node.stargazerCount,
        language: node.primaryLanguage?.name ?? null,
        topics: node.repositoryTopics.nodes.map(topic => topic.topic.name),
        html_url: node.url,
        homepage: node.homepageUrl,
        fork: node.isFork,
        archived: node.isArchived,
        created_at: node.createdAt,
        pushed_at: node.pushedAt,
      }))
    }).pipe(Effect.withSpan('GitHub.fetchReposGraphql'))

    return { fetchRepos, fetchReposGraphql }
  }),
}) {
  static readonly layer = Layer.effect(this, this.make).pipe(Layer.provide(FetchHttpClient.layer))
}
