import { Link, useViewTransitionState } from 'react-router'
import { articlePath } from '#src/lib/article-paths.js'
import { ARTICLE_TITLE, useRouteMotion } from './page-motion.js'

/**
 * A row's link to an article. It takes the article title's shared name while a transition
 * to or from its own article runs, so the title morphs between the row and the article's
 * rail (the open and return moments of page-motion.ts).
 */
export function ArticleLink({
  slug,
  className,
  children,
}: {
  slug: string
  className?: string
  children: React.ReactNode
}) {
  const path = articlePath(slug)
  const morphing = useViewTransitionState(path)
  return (
    <Link
      to={path}
      viewTransition={useRouteMotion()}
      style={{ viewTransitionName: morphing ? ARTICLE_TITLE : undefined }}
      className={className}
    >
      {children}
    </Link>
  )
}
