import { useSearchParams } from 'react-router'
import { filterByTags, selectedTagsFrom } from '#src/lib/article-filter.js'
import { getArticles, tagList, type ArticleMeta } from '#src/lib/articles.js'
import { personMeta } from '#src/lib/person-meta.js'
import { railLabel } from '#src/lib/site-pages.js'
import { ArticleLink } from '#src/components/ArticleLink.js'
import { RailSection, rail } from '#src/components/RailSection.js'
import { TagFilter } from '#src/components/TagFilter.js'
import type { Route } from './+types/blog'

export const meta = (_args: Route.MetaArgs) =>
  personMeta({
    title: 'Blog - Daniel F. Gray',
    description: 'Writing on software development, and a few posts on music, by Daniel F. Gray.',
    path: '/blog',
  })

export function loader() {
  const articles = getArticles()
  return { articles, tags: tagList(articles) }
}

// The loader reads no request data, so a tag-filter change (a new ?tag= search) cannot
// change its result. Skipping the reload keeps the filter's rows moment immediate.
export function shouldRevalidate() {
  return false
}

export default function Blog({ loaderData: { articles, tags } }: Route.ComponentProps) {
  const [searchParams] = useSearchParams()
  const selectedTags = selectedTagsFrom(searchParams)
  const { articles: shown, intersectingTags } = filterByTags(articles, selectedTags)
  return (
    <RailSection {...railLabel('blog')}>
      <TagFilter allTags={tags} selectedTags={selectedTags} intersectingTags={intersectingTags} />
      <ul className={`divide-y border-y ${rail.divider} divide-stack-line`}>
        {shown.map(article => (
          <BlogRow key={article.slug} article={article} />
        ))}
      </ul>
      {shown.length === 0 && (
        <p className={`py-4 text-sm ${rail.faint}`}>No article carries every one of those tags.</p>
      )}
    </RailSection>
  )
}

function BlogRow({ article }: { article: ArticleMeta }) {
  return (
    <li className="page-motion-row grid gap-1 py-4 sm:grid-cols-[8rem_1fr_auto] sm:gap-6">
      <time dateTime={article.date} className={`text-sm ${rail.faint}`}>
        {article.date.slice(0, 10)}
      </time>
      {/* w-fit: the morph's box hugs the text, not the whole grid cell. */}
      <ArticleLink slug={article.slug} className={`w-fit ${rail.link}`}>
        {article.title}
      </ArticleLink>
      <span className={`text-xs ${rail.faint}`}>{article.tags?.slice(0, 2).join(' ')}</span>
    </li>
  )
}
