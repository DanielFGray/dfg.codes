import { personMeta } from '#~/lib/person-meta.js'
import type { Route } from './+types/home'

// The page is the timeline layout (routes/timeline.tsx), which draws everything. A leaf
// route with no component is a resource route, so this one has an empty one. The view shows everything.
export const meta = (_args: Route.MetaArgs) =>
  personMeta({
    title: 'Daniel F. Gray',
    description: 'Software developer and music teacher based in Houston, Texas.',
    path: '/',
  })

export default function Page() {
  return null
}
