import { Link } from 'react-router'
import { SiteNav } from './SiteNav.js'
import { sitePages } from '#src/lib/site-pages.js'
import { RailSection } from './RailSection.js'

/**
 * A failed page in the rail look: the HTTP status as the heading, a short label and one
 * sentence, and a link to each page. `detail` (an error's message and stack) shows only
 * when the caller passes it, which the root boundary does in development.
 */
export function ErrorPage({
  status,
  title,
  message,
  detail,
}: {
  status: number
  title: string
  message: string
  detail?: string
}) {
  return (
    // pt-16: the room the site layout leaves for the fixed nav.
    <div className="min-h-full w-full self-start bg-stack-bg pt-16 text-stack-text">
      <RailSection id="error" title={String(status)}>
        <div className="max-w-prose space-y-8">
          <p className="text-lg leading-relaxed">
            <strong className="text-stack-strong">{title}.</strong> {message}
          </p>
          <ul className="flex flex-wrap gap-x-6 gap-y-2 text-sm font-medium">
            {sitePages.map(p => (
              <li key={p.id}>
                <Link to={p.route} className="text-stack-strong hover:text-stack-accent">
                  {p.label}
                </Link>
              </li>
            ))}
          </ul>
          {detail && (
            <pre className="overflow-x-auto rounded border border-stack-line p-4 font-mono text-xs text-stack-muted">
              {detail}
            </pre>
          )}
        </div>
      </RailSection>
      <SiteNav />
    </div>
  )
}
