import { getArticles } from '#src/lib/articles.js'
import { personMeta } from '#src/lib/person-meta.js'
import { loadProjects } from '#src/lib/projects.server.js'
import { Timeline } from '#src/components/timeline/Timeline.js'
import type { Route } from './+types/home'

export const meta = (_args: Route.MetaArgs) =>
  personMeta({
    title: 'Daniel F. Gray',
    description: 'Software developer and music teacher based in Houston, Texas.',
    path: '/',
  })

export const loader = async () => ({ articles: getArticles(), projects: await loadProjects() })

export default function Home({ loaderData }: Route.ComponentProps) {
  return <Timeline articles={loaderData.articles} projects={loaderData.projects} />
}
