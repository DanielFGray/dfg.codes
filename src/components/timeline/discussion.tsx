// What readers did with each post, shown on the timeline: star and comment counts beside a
// post, its newest comment under it, and the top posts under the header. All of it comes
// from the home loader's one top-posts call, which ranks the posts (a comment counts five
// times a star), so the server render already holds it.
import { Link } from 'react-router'
import ago from 's-ago'
import { ArticleLink } from '#~/components/ArticleLink.js'
import { articlePath } from '#~/lib/article-paths.js'
import type { ArticleMeta } from '#~/lib/articles.js'
import type { TopPosts } from '#~/services/discussion.js'

/** One post's stars, comments and newest comment, as loader data carries it. */
export type PostActivity = typeof TopPosts.Encoded

/** The highest-ranked posts that still exist as articles, in the API's order. */
export function TopPostsLine({
  articles,
  activity,
}: {
  articles: readonly ArticleMeta[]
  activity: ReadonlyMap<string, PostActivity>
}) {
  const bySlug = new Map(articles.map(a => [a.slug, a]))
  const top = [...activity.keys()].flatMap(slug => bySlug.get(slug) ?? []).slice(0, 4)
  if (top.length === 0) return null
  return (
    <p className="mt-3 flex flex-wrap items-baseline gap-x-3 gap-y-1 text-sm">
      <span className="font-mono text-xs text-page-faint">top:</span>
      {top.map(article => (
        <ArticleLink
          key={article.slug}
          slug={article.slug}
          className="text-page-strong hover:text-page-accent"
        >
          {article.title}
        </ArticleLink>
      ))}
    </p>
  )
}

/** "★ 14 · 💬 6", read aloud as "14 stars, 6 comments"; nothing for a quiet post. */
export function PostCounts({ post }: { post: PostActivity | undefined }) {
  if (!post) return null
  const { total_votes: stars, comment_count: comments } = post
  const parts = [
    stars > 0 && { glyph: `★ ${stars}`, words: `${stars} ${stars === 1 ? 'star' : 'stars'}` },
    comments > 0 && {
      glyph: `💬 ${comments}`,
      words: `${comments} ${comments === 1 ? 'comment' : 'comments'}`,
    },
  ].filter(part => !!part)
  if (parts.length === 0) return null
  return (
    <span className="ml-2 font-mono text-xs whitespace-nowrap text-page-faint">
      <span aria-hidden="true">{parts.map(p => p.glyph).join(' · ')}</span>
      <span className="sr-only">{parts.map(p => p.words).join(', ')}</span>
    </span>
  )
}

/** A post's newest comment as one quiet line under its row, linking to the comment. */
export function LatestComment({ post }: { post: PostActivity | undefined }) {
  const comment = post?.latest_comment
  if (!comment) return null
  return (
    <Link
      to={`${articlePath(comment.slug)}#comment_${comment.comment_id}`}
      className="mt-1 flex min-w-0 items-center gap-1.5 text-xs text-page-faint hover:text-page-accent"
    >
      <span aria-hidden="true">↳</span>
      <span className="flex-none text-page-muted">{comment.user.username}</span>
      {/* The age can tick over between the server render and hydration. */}
      <time dateTime={comment.created_at} className="flex-none font-mono" suppressHydrationWarning>
        {ago(new Date(comment.created_at))}
      </time>
      <span className="truncate">“{comment.body}”</span>
    </Link>
  )
}
