import { personMeta } from '#~/lib/person-meta.js'
import type { Route } from './+types/blog'

// The page is the timeline layout (routes/timeline.tsx), which draws everything. A leaf
// route with no component is a resource route, so this one has an empty one. The view shows posts.
export const meta = (_args: Route.MetaArgs) =>
  personMeta({
    title: 'Blog - Daniel F. Gray',
    description: 'Writing on software development, and a few posts on music, by Daniel F. Gray.',
    path: '/blog',
  })

export default function Page() {
  return null
}
