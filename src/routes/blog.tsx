import { useSearchParams } from 'react-router'
import { filterByTags, selectedTagsFrom } from '#~/lib/article-filter.js'
import { getArticles, tagList } from '#~/lib/articles.js'
import { discussionApi, loadPostActivity } from '#~/lib/discussion.server.js'
import { personMeta } from '#~/lib/person-meta.js'
import { railLabel } from '#~/lib/site-pages.js'
import { RailSection, rail } from '#~/components/RailSection.js'
import { TagFilter } from '#~/components/TagFilter.js'
import { timelineEntries } from '#~/components/timeline/entries.js'
import { TimelineList } from '#~/components/timeline/Timeline.js'
import type { Route } from './+types/blog'

export const meta = (_args: Route.MetaArgs) =>
  personMeta({
    title: 'Blog - Daniel F. Gray',
    description: 'Writing on software development, and a few posts on music, by Daniel F. Gray.',
    path: '/blog',
  })

export async function loader({ context }: Route.LoaderArgs) {
  const articles = getArticles()
  const activity = await loadPostActivity(context.get(discussionApi))
  return { articles, tags: tagList(articles), activity }
}

// A tag-filter change (a new ?tag= search) does not change the loader's result, which
// reads no request data. Skipping the reload keeps the filter's rows moment immediate.
export function shouldRevalidate() {
  return false
}

export default function Blog({ loaderData: { articles, tags, activity } }: Route.ComponentProps) {
  const [searchParams] = useSearchParams()
  const selectedTags = selectedTagsFrom(searchParams)
  const { articles: shown, intersectingTags } = filterByTags(articles, selectedTags)
  return (
    <RailSection {...railLabel('blog')}>
      <TagFilter allTags={tags} selectedTags={selectedTags} intersectingTags={intersectingTags} />
      <TimelineList entries={timelineEntries(shown, [])} activity={activity} />
      {shown.length === 0 && (
        <p className={`py-4 text-sm ${rail.faint}`}>No article carries every one of those tags.</p>
      )}
    </RailSection>
  )
}
