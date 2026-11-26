import { Link } from "react-router";
import { SiteNav } from "./SiteNav.js";
import { RailSection } from "./stack/RailSections.js";
import { sections } from "./stack/sections.js";

/**
 * A failed page in the rail look: the HTTP status as the numeral, a short label, one
 * sentence and a link to each section. `detail` (an error's message and stack) shows only
 * when the caller passes it, which the root boundary does in development.
 */
export function ErrorPage({
  status,
  title,
  message,
  detail,
}: {
  status: number;
  title: string;
  message: string;
  detail?: string;
}) {
  return (
    <div className="min-h-full w-full self-start bg-stack-bg text-stack-text">
      <RailSection id="error" numeral={String(status)} title={title}>
        <div className="max-w-prose space-y-8">
          <p className="text-lg leading-relaxed">{message}</p>
          <ul className="flex flex-wrap gap-x-6 gap-y-2 text-sm font-medium">
            {sections.map((s) => (
              <li key={s.id}>
                <Link to={s.route} className="text-stack-strong hover:text-stack-accent">
                  {s.label}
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
  );
}
