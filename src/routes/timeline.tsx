import { Effect, Schema } from 'effect'
import { useLocation, useSearchParams, type ShouldRevalidateFunctionArgs } from 'react-router'
import { getArticles } from '#~/lib/articles.js'
import { discussionApi, loadPostActivity } from '#~/lib/discussion.server.js'
import { useLiveProjects } from '#~/lib/live-projects.js'
import { loadProjects } from '#~/lib/projects.server.js'
import { timelineView } from '#~/lib/site-pages.js'
import { selectedTagsFrom } from '#~/lib/tag-filter.js'
import { queryFrom, SearchMatches } from '#~/services/search.js'
import { TagFilter } from '#~/components/TagFilter.js'
import { shownEntries } from '#~/components/timeline/entries.js'
import { Timeline } from '#~/components/timeline/Timeline.js'
import type { Route } from './+types/timeline'

/**
 * Home, Blog and Projects: one timeline under three addresses (see `timelineView`). This
 * layout stays mounted while the visitor moves among them, so a row both views show is
 * the same element before and after, and the views moment slides it (page-motion.ts).
 * The child routes hold only each address's meta.
 *
 * `?q=` searches (docs/design/search.md): the loader asks the API what matches, and the
 * view shows only that. The project list stays live: a change the server pushes swaps in
 * (`useLiveProjects`).
 */
export const loader = async ({ request, context }: Route.LoaderArgs) => {
  const api = context.get(discussionApi)
  const articles = getArticles()
  const query = queryFrom(new URL(request.url).searchParams)
  const [projects, activity, matches] = await Promise.all([
    loadProjects(api),
    loadPostActivity(api),
    query === ''
      ? null
      : api
          .search({ query: { q: query } })
          .pipe(Effect.flatMap(Schema.encodeEffect(SearchMatches)), Effect.runPromise),
  ])
  return { articles, projects, activity, query, matches }
}

// A change of view or of ?tag= filters what the loader already returned, so it skips the
// reload and the views or rows moment starts at once. A new query needs the API.
export function shouldRevalidate({
  currentUrl,
  nextUrl,
  defaultShouldRevalidate,
}: ShouldRevalidateFunctionArgs) {
  const withinTimeline =
    timelineView(currentUrl.pathname) !== undefined && timelineView(nextUrl.pathname) !== undefined
  if (!withinTimeline) return defaultShouldRevalidate
  return queryFrom(currentUrl.searchParams) !== queryFrom(nextUrl.searchParams)
}

export default function TimelinePage({
  loaderData: { articles, projects: loadedProjects, activity, query, matches },
}: Route.ComponentProps) {
  const projects = useLiveProjects(loadedProjects)
  const { pathname } = useLocation()
  const [searchParams] = useSearchParams()
  const view = timelineView(pathname)
  if (view === undefined) throw new Error(`${pathname} is not a timeline view`)
  const selectedTags = selectedTagsFrom(searchParams)
  const { entries, tags, intersectingTags } = shownEntries(articles, projects ?? [], {
    view,
    tags: selectedTags,
    matches,
  })

  return (
    <Timeline
      entries={entries}
      activity={activity}
      notes={[
        query === '' ? null : `matching “${query}”`,
        projects === null && view !== 'posts'
          ? 'GitHub did not answer, so no projects are shown'
          : null,
      ]}
      filter={
        <TagFilter
          allTags={tags}
          selectedTags={selectedTags}
          intersectingTags={intersectingTags}
          collapsible={view === 'all'}
        />
      }
      empty={emptyText(query, selectedTags.length > 0)}
      foldProjects={view === 'all' && query === '' && selectedTags.length === 0}
    />
  )
}

/** What the view says when it shows nothing, from the filters that emptied it. */
function emptyText(query: string, tagged: boolean): string {
  if (query !== '') return `Nothing matches “${query}”${tagged ? ' with those tags' : ''}.`
  return tagged ? 'Nothing carries every one of those tags.' : 'Nothing to show.'
}
