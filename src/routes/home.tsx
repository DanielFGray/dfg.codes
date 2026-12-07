import { getArticles } from '#~/lib/articles.js'
import { personMeta } from '#~/lib/person-meta.js'
import { discussionApi, loadPostActivity } from '#~/lib/discussion.server.js'
import { loadProjects } from '#~/lib/projects.server.js'
import { Timeline } from '#~/components/timeline/Timeline.js'
import type { Route } from './+types/home'

export const meta = (_args: Route.MetaArgs) =>
  personMeta({
    title: 'Daniel F. Gray',
    description: 'Software developer and music teacher based in Houston, Texas.',
    path: '/',
  })

export const loader = async ({ context }: Route.LoaderArgs) => {
  const api = context.get(discussionApi)
  const [projects, activity] = await Promise.all([loadProjects(api), loadPostActivity(api)])
  return { articles: getArticles(), projects, activity }
}

export default function Home({ loaderData }: Route.ComponentProps) {
  return (
    <Timeline
      articles={loaderData.articles}
      projects={loaderData.projects}
      activity={loaderData.activity}
    />
  )
}
