import { categories } from '#src/data/projects.js'
import { personMeta } from '#src/lib/person-meta.js'
import { loadProjects } from '#src/lib/projects.server.js'
import { railLabel } from '#src/lib/site-pages.js'
import type { ProjectEncoded } from '#src/services/projects.js'
import { RailSection, rail } from '#src/components/RailSection.js'
import { GitHubIcon } from '#src/components/SocialIcons.js'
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
        <p className="text-stack-muted">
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
                <ul className={`divide-y border-y ${rail.divider} divide-stack-line`}>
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
  const href = project.liveUrl ?? project.repoUrl
  const facts = [project.language, project.stars != null ? `${project.stars}★` : null]
    .filter(Boolean)
    .join(' · ')
  return (
    <li className="grid gap-1 py-3 sm:grid-cols-[13rem_1fr] sm:gap-6">
      <div className="font-mono text-sm break-words">
        {href ? (
          <a href={href} className={rail.link}>
            {project.name}
          </a>
        ) : (
          <span className="text-stack-strong">{project.name}</span>
        )}
        {project.liveUrl && (
          <IconLink href={project.liveUrl} label={`${project.name} live site`}>
            <ExternalLinkIcon />
          </IconLink>
        )}
        {project.repoUrl && (
          <IconLink href={project.repoUrl} label={`${project.name} source on GitHub`}>
            <GitHubIcon />
          </IconLink>
        )}
      </div>
      <div className="text-sm text-stack-muted">
        {project.description}
        {facts && <span className={`mt-1 block text-xs ${rail.faint}`}>{facts}</span>}
      </div>
    </li>
  )
}

function IconLink({
  href,
  label,
  children,
}: {
  href: string
  label: string
  children: React.ReactElement
}) {
  return (
    <a
      href={href}
      aria-label={label}
      title={label}
      className="ml-2 inline-flex size-4 align-[-0.125em] text-stack-faint hover:text-stack-accent [&>svg]:size-full [&>svg]:fill-current"
    >
      {children}
    </a>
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
