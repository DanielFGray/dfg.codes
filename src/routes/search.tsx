import { Effect, Schema } from 'effect'
import { getArticles } from '#~/lib/articles.js'
import { discussionApi, loadPostActivity } from '#~/lib/discussion.server.js'
import { personMeta } from '#~/lib/person-meta.js'
import { loadProjects } from '#~/lib/projects.server.js'
import { SearchMatches } from '#~/services/search.js'
import { RailSection, rail } from '#~/components/RailSection.js'
import { SearchForm } from '#~/components/SearchForm.js'
import { timelineEntries } from '#~/components/timeline/entries.js'
import { TimelineList } from '#~/components/timeline/Timeline.js'
import type { Route } from './+types/search'

export const meta = (_args: Route.MetaArgs) =>
  personMeta({
    title: 'Search - Daniel F. Gray',
    description: 'Search the posts and projects of Daniel F. Gray.',
    path: '/search',
  })

/** The posts and projects matching `?q=`, for the timeline list. No query matches nothing. */
export async function loader({ request, context }: Route.LoaderArgs) {
  const query = (new URL(request.url).searchParams.get('q') ?? '').trim().slice(0, 200)
  if (query === '') return { query, articles: [], projects: [], activity: null }

  const api = context.get(discussionApi)
  const [matches, projects, activity] = await Promise.all([
    api
      .search({ query: { q: query } })
      .pipe(Effect.flatMap(Schema.encodeEffect(SearchMatches)), Effect.runPromise),
    loadProjects(api),
    loadPostActivity(api),
  ])
  const posts = new Set(matches.posts)
  const names = new Set(matches.projects)
  return {
    query,
    articles: getArticles().filter(article => posts.has(article.slug)),
    projects: (projects ?? []).filter(project => names.has(project.name)),
    activity,
  }
}

export default function Search({
  loaderData: { query, articles, projects, activity },
}: Route.ComponentProps) {
  const entries = timelineEntries(articles, projects)
  return (
    <RailSection id="search" title="Search">
      <SearchForm
        query={query}
        label="search:"
        autoFocus={query === ''}
        className={`mb-6 text-sm ${rail.faint}`}
      />
      {query !== '' &&
        (entries.length > 0 ? (
          <TimelineList entries={entries} activity={activity} />
        ) : (
          <p className={`py-4 text-sm ${rail.faint}`}>Nothing matches “{query}”.</p>
        ))}
    </RailSection>
  )
}
