import { Effect, Schema } from 'effect'
import { useLocation, useSearchParams, type ShouldRevalidateFunctionArgs } from 'react-router'
import { selectedTagsFrom } from '#~/lib/article-filter.js'
import { getArticles, tagList } from '#~/lib/articles.js'
import { discussionApi, loadPostActivity } from '#~/lib/discussion.server.js'
import { loadProjects } from '#~/lib/projects.server.js'
import { timelineView } from '#~/lib/site-pages.js'
import { queryFrom, SearchMatches } from '#~/services/search.js'
import { TagFilter } from '#~/components/TagFilter.js'
import { shownEntries } from '#~/components/timeline/entries.js'
import { Timeline } from '#~/components/timeline/Timeline.js'
import type { Route } from './+types/timeline'

/**
 * Home, Blog and Projects: one timeline under three addresses (see `timelineView`). This
 * layout stays mounted while the visitor moves among them, so a row both views show is
 * the same element before and after, and the rows moment slides it (page-motion.ts).
 * The child routes hold only each address's meta.
 *
 * `?q=` searches (docs/design/search.md): the loader asks the API what matches, and the
 * view shows only that.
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
  return { articles, tags: tagList(articles), projects, activity, query, matches }
}

// A change of view or of ?tag= filters what the loader already returned, so it skips the
// reload and the rows moment starts at once. A new query needs the API.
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
  loaderData: { articles, tags, projects, activity, query, matches },
}: Route.ComponentProps) {
  const { pathname } = useLocation()
  const [searchParams] = useSearchParams()
  const view = timelineView(pathname)
  if (view === undefined) throw new Error(`${pathname} is not a timeline view`)
  const selectedTags = selectedTagsFrom(searchParams)
  const { entries, intersectingTags } = shownEntries(articles, projects ?? [], {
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
        view !== 'projects' && (
          <TagFilter
            allTags={tags}
            selectedTags={selectedTags}
            intersectingTags={intersectingTags}
          />
        )
      }
      empty={emptyText(query, selectedTags.length > 0)}
    />
  )
}

/** What the view says when it shows nothing, from the filters that emptied it. */
function emptyText(query: string, tagged: boolean): string {
  if (query !== '') return `Nothing matches “${query}”${tagged ? ' with those tags' : ''}.`
  return tagged ? 'No post carries every one of those tags.' : 'Nothing to show.'
}
