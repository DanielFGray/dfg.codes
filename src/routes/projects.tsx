import { categories } from '#~/data/projects.js'
import { personMeta } from '#~/lib/person-meta.js'
import { loadProjects } from '#~/lib/projects.server.js'
import { railLabel } from '#~/lib/site-pages.js'
import type { ProjectEncoded } from '#~/services/projects.js'
import { RailSection, rail } from '#~/components/RailSection.js'
import { GitHubIcon } from '#~/components/SocialIcons.js'
import type { Route } from './+types/projects'

export const meta = (_args: Route.MetaArgs) =>
  personMeta({
    title: 'Projects - Daniel F. Gray',
    description: 'Things Daniel F. Gray has made, and where they are running.',
    path: '/projects',
  })

export const loader = async () => ({ projects: await loadProjects() })

const GITHUB_PROFILE = 'https://github.com/danielfgray'

export default function Projects({ loaderData: { projects } }: Route.ComponentProps) {
  return (
    <RailSection {...railLabel('projects')}>
      {projects === null ? (
        <p className="text-page-muted">
          The project list is unavailable right now. The code is on{' '}
          <a href={GITHUB_PROFILE} className={rail.link}>
            GitHub
          </a>
          .
        </p>
      ) : (
        <div className="space-y-12">
          {categories.map(category => {
            const inCategory = projects.filter(p => p.category === category.id)
            if (inCategory.length === 0) return null
            return (
              <div key={category.id}>
                <h2 className={`mb-2 text-xs ${rail.faint}`}>{category.label}</h2>
                <ul className={`divide-y border-y ${rail.divider} divide-page-line`}>
                  {inCategory.map(project => (
                    <ProjectRow key={project.name} project={project} />
                  ))}
                </ul>
              </div>
            )
          })}
        </div>
      )}
    </RailSection>
  )
}

function ProjectRow({ project }: { project: ProjectEncoded }) {
  // The name links to the first of these, and carries that link's icon; the
  // others follow as icon-only links.
  const [primary, ...others] = [
    project.liveUrl && { href: project.liveUrl, label: 'live site', icon: <ExternalLinkIcon /> },
    project.repoUrl && { href: project.repoUrl, label: 'source on GitHub', icon: <GitHubIcon /> },
  ].filter(link => !!link)
  const facts = [project.language, project.stars != null ? `${project.stars}★` : null]
    .filter(Boolean)
    .join(' · ')
  return (
    <li className="grid gap-1 py-3 sm:grid-cols-[13rem_1fr] sm:gap-6">
      <div className="font-mono text-sm break-words">
        {primary ? (
          <a
            href={primary.href}
            title={`${project.name} ${primary.label}`}
            className={`group ${rail.link}`}
          >
            {project.name}
            <Icon className="text-page-faint group-hover:text-page-accent">{primary.icon}</Icon>
          </a>
        ) : (
          <span className="text-page-strong">{project.name}</span>
        )}
        {others.map(link => (
          <a
            key={link.href}
            href={link.href}
            aria-label={`${project.name} ${link.label}`}
            title={`${project.name} ${link.label}`}
            className="text-page-faint hover:text-page-accent"
          >
            <Icon>{link.icon}</Icon>
          </a>
        ))}
      </div>
      <div className="text-sm text-page-muted">
        {project.description}
        {facts && <span className={`mt-1 block text-xs ${rail.faint}`}>{facts}</span>}
      </div>
    </li>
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
