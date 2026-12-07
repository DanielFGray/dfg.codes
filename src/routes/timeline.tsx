import { useLocation, useSearchParams, type ShouldRevalidateFunctionArgs } from 'react-router'
import { selectedTagsFrom } from '#~/lib/article-filter.js'
import { getArticles, tagList } from '#~/lib/articles.js'
import { discussionApi, loadPostActivity } from '#~/lib/discussion.server.js'
import { loadProjects } from '#~/lib/projects.server.js'
import { timelineView } from '#~/lib/site-pages.js'
import { TagFilter } from '#~/components/TagFilter.js'
import { shownEntries } from '#~/components/timeline/entries.js'
import { Timeline } from '#~/components/timeline/Timeline.js'
import type { Route } from './+types/timeline'

/**
 * Home, Blog and Projects: one timeline under three addresses (see `timelineView`). This
 * layout stays mounted while the visitor moves among them, so a row both views show is
 * the same element before and after, and the rows moment slides it (page-motion.ts).
 * The child routes hold only each address's meta.
 */
export const loader = async ({ context }: Route.LoaderArgs) => {
  const api = context.get(discussionApi)
  const articles = getArticles()
  const [projects, activity] = await Promise.all([loadProjects(api), loadPostActivity(api)])
  return { articles, tags: tagList(articles), projects, activity }
}

// A change of view or of ?tag= filters what the loader already returned, so it skips the
// reload and the rows moment starts at once.
export function shouldRevalidate({
  currentUrl,
  nextUrl,
  defaultShouldRevalidate,
}: ShouldRevalidateFunctionArgs) {
  const withinTimeline =
    timelineView(currentUrl.pathname) !== undefined && timelineView(nextUrl.pathname) !== undefined
  return withinTimeline ? false : defaultShouldRevalidate
}

export default function TimelinePage({
  loaderData: { articles, tags, projects, activity },
}: Route.ComponentProps) {
  const { pathname } = useLocation()
  const [searchParams] = useSearchParams()
  const view = timelineView(pathname)
  if (view === undefined) throw new Error(`${pathname} is not a timeline view`)
  const selectedTags = selectedTagsFrom(searchParams)
  const { entries, intersectingTags } = shownEntries(articles, projects ?? [], {
    view,
    tags: selectedTags,
  })

  return (
    <Timeline
      entries={entries}
      activity={activity}
      note={
        projects === null && view !== 'posts'
          ? 'GitHub did not answer, so no projects are shown'
          : undefined
      }
      filter={
        view !== 'projects' && (
          <TagFilter
            allTags={tags}
            selectedTags={selectedTags}
            intersectingTags={intersectingTags}
          />
        )
      }
      empty={
        selectedTags.length > 0 ? 'No post carries every one of those tags.' : 'Nothing to show.'
      }
    />
  )
}
