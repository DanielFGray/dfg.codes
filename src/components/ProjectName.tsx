import type { ProjectEncoded } from '#~/services/projects.js'
import { GitHubIcon } from '#~/components/SocialIcons.js'

const link = 'text-page-strong hover:text-page-accent'

/**
 * A project's name in monospace, linked to its live site, else its repository, with that
 * link's icon. When it has both, the repository follows as an icon-only link.
 */
export function ProjectName({ project }: { project: ProjectEncoded }) {
  const [primary, ...others] = [
    project.liveUrl && { href: project.liveUrl, label: 'live site', icon: <ExternalLinkIcon /> },
    project.repoUrl && { href: project.repoUrl, label: 'source on GitHub', icon: <GitHubIcon /> },
  ].filter(link => !!link)
  return (
    <span className="font-mono">
      {primary ? (
        <a
          href={primary.href}
          title={`${project.name} ${primary.label}`}
          className={`group ${link}`}
        >
          {project.name}
          <Icon className="text-page-faint group-hover:text-page-accent">{primary.icon}</Icon>
        </a>
      ) : (
        <span className="text-page-strong">{project.name}</span>
      )}
      {others.map(other => (
        <a
          key={other.href}
          href={other.href}
          aria-label={`${project.name} ${other.label}`}
          title={`${project.name} ${other.label}`}
          className="text-page-faint hover:text-page-accent"
        >
          <Icon>{other.icon}</Icon>
        </a>
      ))}
    </span>
  )
}

function Icon({ className = '', children }: { className?: string; children: React.ReactElement }) {
  return (
    <span
      aria-hidden="true"
      className={`ml-2 inline-flex size-4 align-[-0.125em] [&>svg]:size-full [&>svg]:fill-current ${className}`}
    >
      {children}
    </span>
  )
}

function ExternalLinkIcon() {
  return (
    <svg viewBox="0 0 20 20" aria-hidden="true">
      <path d="M11 3a1 1 0 1 0 0 2h2.586l-6.293 6.293a1 1 0 1 0 1.414 1.414L15 6.414V9a1 1 0 1 0 2 0V4a1 1 0 0 0-1-1h-5Z" />
      <path d="M5 5a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2v-3a1 1 0 1 0-2 0v3H5V7h3a1 1 0 0 0 0-2H5Z" />
    </svg>
  )
}
