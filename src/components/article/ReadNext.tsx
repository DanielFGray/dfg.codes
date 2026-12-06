import { Link } from 'react-router'
import { articlePath } from '#~/lib/article-paths.js'
import { getArticles, type ArticleMeta } from '#~/lib/articles.js'
import { useTopPostSlugs } from '#~/lib/comments.js'
import { readNext } from '#~/lib/read-next.js'

/**
 * The posts to read after this one (see `readNext`). Articles are prerendered, so the HTML
 * holds the related posts only; the ranking that fills the list arrives from the
 * discussion API in the browser. The links run no view transition: page-motion.ts has no
 * moment for one article to another.
 */
export function ReadNext({ current }: { current: ArticleMeta }) {
  const { data: ranked = [] } = useTopPostSlugs()
  const posts = readNext(current, getArticles(), ranked)
  if (posts.length === 0) return null
  return (
    <nav
      aria-labelledby="read-next-title"
      className="mt-24 max-w-3xl border-t border-page-line pt-6"
    >
      <h2 id="read-next-title" className="font-mono text-xs text-page-faint">
        Read next
      </h2>
      <ul className="mt-3 space-y-3">
        {posts.map(post => (
          <li key={post.slug}>
            <Link to={articlePath(post.slug)} className="text-page-strong hover:text-page-accent">
              {post.title}
            </Link>
            {post.description && (
              <p className="line-clamp-2 text-sm text-page-muted">{post.description}</p>
            )}
          </li>
        ))}
      </ul>
    </nav>
  )
}
