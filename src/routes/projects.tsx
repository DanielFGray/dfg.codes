import { categories } from '#src/data/projects.js'
import { personMeta } from '#src/lib/person-meta.js'
import { loadProjects } from '#src/lib/projects.server.js'
import { railLabel } from '#src/lib/site-pages.js'
import type { ProjectEncoded } from '#src/services/projects.js'
import { RailSection, rail } from '#src/components/RailSection.js'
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
        {project.liveUrl && project.repoUrl && (
          <a
            href={project.repoUrl}
            className="ml-3 text-xs text-stack-faint hover:text-stack-accent"
          >
            source
          </a>
        )}
      </div>
      <div className="text-sm text-stack-muted">
        {project.description}
        {facts && <span className={`mt-1 block text-xs ${rail.faint}`}>{facts}</span>}
      </div>
    </li>
  )
}
