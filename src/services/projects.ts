import { Schema as S } from 'effect'

export const Category = S.Literals(['apps', 'dev-tools', 'agent-tooling', 'sites'] as const)
export type Category = S.Schema.Type<typeof Category>

export class Project extends S.Class<Project, { readonly brand: unique symbol }>('Project')({
  name: S.String,
  description: S.NullOr(S.String),
  category: Category,
  stars: S.NullOr(S.Finite),
  language: S.NullOr(S.String),
  liveUrl: S.NullOr(S.String),
  repoUrl: S.NullOr(S.String),
  /** When the GitHub repository was created; null for a project with no public repository. */
  createdAt: S.NullOr(S.DateTimeUtcFromString),
  /** The repository's last push; null with no public repository, or one never pushed to. */
  pushedAt: S.NullOr(S.DateTimeUtcFromString),
}) {}

export const ProjectList = S.Array(Project)

/** The project as it crosses the loader boundary: the schema's encoded representation. */
export type ProjectEncoded = (typeof Project)['Encoded']

/** A GitHub repository as fetched, before it is merged with the registry. */
export const RepoInfo = S.Struct({
  name: S.String,
  description: S.NullOr(S.String),
  stargazers_count: S.Finite,
  language: S.NullOr(S.String),
  topics: S.Array(S.String),
  html_url: S.String,
  homepage: S.NullOr(S.String),
  fork: S.Boolean,
  archived: S.Boolean,
  created_at: S.DateTimeUtcFromString,
  pushed_at: S.NullOr(S.DateTimeUtcFromString),
})

export type RepoInfo = S.Schema.Type<typeof RepoInfo>
