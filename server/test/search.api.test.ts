import { NodeServices } from '@effect/platform-node'
import { expect, layer } from '@effect/vitest'
import { Effect, Layer, Option } from 'effect'

import { TestApi } from './apiHarness.js'
import { GitHubConfiguration, GitHubHttpClient } from '../discussion/auth.js'
import { InProcessApi } from '../inProcessApi.js'
import { readPosts } from '../search/posts.js'
import { replacePosts, replaceProjects } from '../search/write.js'
import { Project } from '../../src/services/projects.js'

const post = (slug: string, title: string, tags: string[], body: string) => ({
  slug,
  title,
  description: null,
  tags,
  published_on: '2023-11-23',
  body,
})

const project = (
  name: string,
  description: string,
  category: Project['category'],
  tags: string[] = [],
) =>
  new Project({
    name,
    description,
    category,
    stars: null,
    language: null,
    liveUrl: null,
    repoUrl: null,
    tags,
    createdAt: null,
  })

const fixturePosts = [
  post(
    'postgres-auth',
    'Authentication with Postgres',
    ['postgresql', 'sql'],
    'Row level security. We were testing Array.prototype.reduceRight in ./App.module.css',
  ),
  post('vim-guide', 'A Vim guide', ['vim'], 'the editor'),
]

const fixtureProjects = [
  project('postgres.garden', 'run postgres in your browser', 'apps'),
  project('effect-stompbox', 'Effect backend framework', 'dev-tools', ['typescript']),
]

/** What `q` matches, as `kind:key` strings in order, so a table of cases reads at a glance. */
const matches = (q: string) =>
  Effect.gen(function* () {
    const api = yield* InProcessApi
    const found = yield* api.search({ query: { q } })
    return [
      ...found.posts.map(slug => `post:${slug}`),
      ...found.projects.map(name => `project:${name}`),
    ].toSorted()
  })

// The search endpoint makes no GitHub call; the API's services still need the configuration.
const SearchApi = TestApi.pipe(
  Layer.provide(
    Layer.succeed(GitHubConfiguration, { credentials: Option.none(), rootUrl: Option.none() }),
  ),
  Layer.provide(GitHubHttpClient.layer),
)

layer(SearchApi, { excludeTestServices: true })('search API', it => {
  it.effect('matches stems, prefixes, typos and the words inside code', () =>
    Effect.gen(function* () {
      yield* replacePosts(fixturePosts)
      yield* replaceProjects(fixtureProjects)

      const cases: ReadonlyArray<readonly [string, ReadonlyArray<string>]> = [
        // Stemmed words: `tests` finds `testing`; a post and a project can both match.
        ['postgres', ['post:postgres-auth', 'project:postgres.garden']],
        ['tests', ['post:postgres-auth']],
        // The last word matches as a prefix.
        ['postg', ['post:postgres-auth', 'project:postgres.garden']],
        ['vi', ['post:vim-guide']],
        // A word no document contains matches the documents' words that are close to it.
        ['postrges', ['post:postgres-auth', 'project:postgres.garden']],
        ['stompbx', ['project:effect-stompbox']],
        // Punctuation separates words, in the document and in the query.
        ['prototype', ['post:postgres-auth']],
        ['app.module.css', ['post:postgres-auth']],
        ['Row-Level', ['post:postgres-auth']],
        ['dev tools', ['project:effect-stompbox']],
        ['garden', ['project:postgres.garden']],
        // A project's tags are searched, as a post's are.
        ['typescript', ['project:effect-stompbox']],
        // Every word must match.
        ['authentication postgres', ['post:postgres-auth']],
        ['authentication vim', []],
        // Stop words are dropped; a query of stop words or of no words matches nothing.
        ['vim the', ['post:vim-guide']],
        ['the', []],
        ['', []],
        ['  !!! ', []],
      ]
      for (const [q, expected] of cases) {
        expect({ q, found: yield* matches(q) }).toEqual({ q, found: expected })
      }
    }),
  )

  it.effect('replacing the index drops what the new list leaves out', () =>
    Effect.gen(function* () {
      yield* replacePosts(fixturePosts)
      yield* replacePosts(fixturePosts.filter(p => p.slug !== 'vim-guide'))
      expect(yield* matches('vim')).toEqual([])

      yield* replaceProjects(fixtureProjects)
      yield* replaceProjects([])
      expect(yield* matches('garden')).toEqual([])
    }),
  )

  it.effect("finds a post by the text of a file it imports with '?raw'", () =>
    Effect.gen(function* () {
      // `isEven` appears only in fp-intro's example files, not in its MDX.
      const posts = yield* readPosts(`${import.meta.dirname}/../../src/content`).pipe(
        Effect.provide(NodeServices.layer),
      )
      yield* replacePosts(posts)
      expect(yield* matches('isEven')).toEqual(['post:fp-intro'])
    }),
  )
})
