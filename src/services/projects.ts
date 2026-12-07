import { Schema as S } from 'effect'

/** A public GitHub repository of the site's owner, as the timeline shows it. */
export class Project extends S.Class<Project, { readonly brand: unique symbol }>('Project')({
  name: S.String,
  description: S.NullOr(S.String),
  /** The repository's homepage, when it has one. */
  liveUrl: S.NullOr(S.String),
  repoUrl: S.String,
  /** The repository's GitHub topics; they share the post tags' names (src/lib/tag-filter.ts). */
  tags: S.Array(S.String),
  createdAt: S.DateTimeUtcFromString,
}) {}

export const ProjectList = S.Array(Project)

/** The project as it crosses the loader boundary: the schema's encoded representation. */
export type ProjectEncoded = (typeof Project)['Encoded']
