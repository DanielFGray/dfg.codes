import { personMeta } from '#~/lib/person-meta.js'
import type { Route } from './+types/projects'

// The page is the timeline layout (routes/timeline.tsx), which draws everything. A leaf
// route with no component is a resource route, so this one has an empty one. The view shows projects.
export const meta = (_args: Route.MetaArgs) =>
  personMeta({
    title: 'Projects - Daniel F. Gray',
    description: 'Things Daniel F. Gray has made, and where they are running.',
    path: '/projects',
  })

export default function Page() {
  return null
}
