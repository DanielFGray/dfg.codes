import { categories } from '#~/data/projects.js'
import { personMeta } from '#~/lib/person-meta.js'
import { discussionApi } from '#~/lib/discussion.server.js'
import { loadProjects } from '#~/lib/projects.server.js'
import { railLabel } from '#~/lib/site-pages.js'
import type { ProjectEncoded } from '#~/services/projects.js'
import { RailSection, rail } from '#~/components/RailSection.js'
import { ProjectName } from '#~/components/ProjectName.js'
import type { Route } from './+types/projects'

export const meta = (_args: Route.MetaArgs) =>
  personMeta({
    title: 'Projects - Daniel F. Gray',
    description: 'Things Daniel F. Gray has made, and where they are running.',
    path: '/projects',
  })

export const loader = async ({ context }: Route.LoaderArgs) => ({
  projects: await loadProjects(context.get(discussionApi)),
})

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
  const facts = [project.language, project.stars != null ? `${project.stars}★` : null]
    .filter(Boolean)
    .join(' · ')
  return (
    <li className="grid gap-1 py-3 sm:grid-cols-[13rem_1fr] sm:gap-6">
      <div className="text-sm break-words">
        <ProjectName project={project} />
      </div>
      <div className="text-sm text-page-muted">
        {project.description}
        {facts && <span className={`mt-1 block text-xs ${rail.faint}`}>{facts}</span>}
      </div>
    </li>
  )
}
