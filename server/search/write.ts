import { sql } from 'kysely'

import type { Project } from '../../src/services/projects.js'
import { ownerQuery } from '../db.js'
import type { PostDocument } from './posts.js'

/** Replaces every indexed post, in one owner transaction. */
export const replacePosts = (posts: readonly PostDocument[]) =>
  ownerQuery.exec(db =>
    db.selectNoFrom(sql`hidden.replace_posts(${JSON.stringify(posts)}::jsonb)`.as('done')),
  )

/** Replaces every indexed project, in one owner transaction. */
export const replaceProjects = (projects: readonly Project[]) =>
  ownerQuery.exec(db =>
    db.selectNoFrom(
      sql`hidden.replace_projects(${JSON.stringify(
        projects.map(({ name, description, category, tags }) => ({
          name,
          description,
          category,
          tags,
        })),
      )}::jsonb)`.as('done'),
    ),
  )
