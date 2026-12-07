import { expect, layer } from '@effect/vitest'
import { Effect, Layer } from 'effect'
import { HttpClient, HttpClientResponse } from 'effect/http'

import { GitHubHttpClient } from '../discussion/auth.js'
import { Forge } from '../projects/forge.js'
import { GitHubForge } from '../projects/github.js'

// A repository's homepage, as GitHub stores it, against the live link the site shows.
const homepages = {
  'no-scheme': 'example.vercel.app',
  'with-scheme': 'https://example.com/app',
  cleared: '',
  unset: null,
  script: 'javascript:alert(1)',
  mail: 'mailto:someone@example.com',
}

const StandInGitHub = Layer.succeed(
  GitHubHttpClient,
  HttpClient.make(request =>
    Effect.succeed(
      HttpClientResponse.fromWeb(
        request,
        Response.json(
          Object.entries(homepages).map(([name, homepage]) => ({
            name,
            description: null,
            topics: [],
            html_url: `https://github.com/example/${name}`,
            homepage,
            fork: false,
            archived: false,
            created_at: '2024-01-02T03:04:05Z',
          })),
        ),
      ),
    ),
  ),
)

layer(GitHubForge.pipe(Layer.provide(StandInGitHub)))('GitHub forge', it => {
  it.effect('a homepage is a link only as an http or https address', () =>
    Effect.gen(function* () {
      const projects = yield* Forge.use(forge => forge.projects)
      expect(Object.fromEntries(projects.map(project => [project.name, project.liveUrl]))).toEqual({
        'no-scheme': 'https://example.vercel.app/',
        'with-scheme': 'https://example.com/app',
        cleared: null,
        unset: null,
        script: null,
        mail: null,
      })
    }),
  )
})
