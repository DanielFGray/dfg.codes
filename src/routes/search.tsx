import { redirect } from 'react-router'

// /search was a page of its own. Search is now the ?q= filter of the timeline, so the old
// address answers 301 to Home with the same query.
export function loader({ request }: { request: Request }) {
  throw redirect(`/${new URL(request.url).search}`, 301)
}
