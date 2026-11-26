import { redirect } from 'react-router'
import { legacyArticleTarget } from '#src/lib/article-paths.js'

// /articles and /articles/<slug> moved to /blog. A 301 tells browsers and search
// engines the move is permanent.
export function loader({ request }: { request: Request }) {
  const target = legacyArticleTarget(new URL(request.url))
  if (!target) throw new Response('Not Found', { status: 404 })
  throw redirect(target, 301)
}
