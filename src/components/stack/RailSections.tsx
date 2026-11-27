// The four content sections of the home stack, in the "index rail" look: a numeral and
// title in a rail on the left (stacked above the content on a phone), content on the right.
import { Link, useSearchParams, useViewTransitionState } from 'react-router'
import { AVATAR_URL, bio, EMAIL } from '#src/data/about.js'
import { categories } from '#src/data/projects.js'
import { uses } from '#src/data/uses.js'
import { filterByTags, selectedTagsFrom } from '#src/lib/article-filter.js'
import { articlePath } from '#src/lib/article-paths.js'
import type { ArticleMeta } from '#src/lib/articles.js'
import type { ProjectEncoded } from '#src/services/projects.js'
import { socials } from '#src/components/SocialIcons.js'
import { ARTICLE_TITLE } from '#src/components/page-motion.js'
import { TagFilter } from './TagFilter.js'
import { sectionNumeral, sections, type SectionId } from './sections.js'

const GITHUB_PROFILE = 'https://github.com/danielfgray'

/** `@name` from a profile URL such as `https://github.com/name`. */
const handle = (href: string) => `@${new URL(href).pathname.slice(1)}`

// Colour roles for the rail look, so a re-theme edits this block and the CSS variables.
const link = 'text-stack-strong hover:text-stack-accent'
const faint = 'font-mono text-stack-faint'
const divider = 'border-stack-line'

export function About() {
  return (
    <RailSection {...sectionLabel('about')}>
      <div className="flex flex-col gap-10 lg:flex-row">
        {/* The frame clips the image, so the hover zoom stays inside the rounded square. */}
        <div className="w-48 shrink-0 self-start overflow-hidden rounded">
          <img
            src={`${AVATAR_URL}?s=384`}
            alt="Daniel F. Gray"
            width={192}
            height={192}
            className="w-full grayscale transition-[scale,filter] duration-250 ease-out hover:scale-115 hover:grayscale-0 motion-reduce:transition-none"
          />
        </div>
        <div className="space-y-10">
          <div className="max-w-prose space-y-4 text-lg leading-relaxed">
            {bio.map(paragraph => (
              <p key={paragraph}>{paragraph}</p>
            ))}
          </div>
          <ul className="space-y-3 text-sm">
            <li>
              <a href={`mailto:${EMAIL}`} className={`${link} font-medium`}>
                {EMAIL}
              </a>
            </li>
            {socials.map(s => (
              <li key={s.label}>
                <a href={s.href} className={`group flex items-center gap-3 ${link}`}>
                  <s.icon className="h-5 w-5 flex-none fill-stack-faint group-hover:fill-stack-accent" />
                  <span>{s.label}</span>
                  <span className={faint}>{handle(s.href)}</span>
                </a>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </RailSection>
  )
}

export function Projects({ projects }: { projects: readonly ProjectEncoded[] | null }) {
  return (
    <RailSection {...sectionLabel('projects')}>
      {projects === null ? (
        <p className="text-stack-muted">
          The project list is unavailable right now. The code is on{' '}
          <a href={GITHUB_PROFILE} className={link}>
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
                <h3 className={`mb-2 text-xs ${faint}`}>{category.label}</h3>
                <ul className={`divide-y border-y ${divider} divide-stack-line`}>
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
  const meta = [project.language, project.stars != null ? `${project.stars}★` : null]
    .filter(Boolean)
    .join(' · ')
  return (
    <li className="grid gap-1 py-3 sm:grid-cols-[13rem_1fr] sm:gap-6">
      <div className="font-mono text-sm break-words">
        {href ? (
          <a href={href} className={link}>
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
        {meta && <span className={`mt-1 block text-xs ${faint}`}>{meta}</span>}
      </div>
    </li>
  )
}

export function Uses() {
  return (
    <RailSection {...sectionLabel('uses')}>
      <div className="space-y-12">
        {uses.map(group => (
          <div key={group.title}>
            <h3 className={`mb-4 text-xs ${faint}`}>{group.title}</h3>
            <dl className="space-y-4">
              {group.items.map(item => (
                <div key={item.title} className="grid gap-1 sm:grid-cols-[16rem_1fr] sm:gap-6">
                  <dt className="text-stack-strong">
                    {item.href ? (
                      <a href={item.href} className={`${link} underline`}>
                        {item.title}
                      </a>
                    ) : (
                      item.title
                    )}
                  </dt>
                  <dd className="text-sm text-stack-muted">{item.body}</dd>
                </div>
              ))}
            </dl>
          </div>
        ))}
      </div>
    </RailSection>
  )
}

export function Blog({
  articles,
  tags,
}: {
  articles: readonly ArticleMeta[]
  tags: readonly string[]
}) {
  const [searchParams] = useSearchParams()
  const selectedTags = selectedTagsFrom(searchParams)
  const { articles: shown, intersectingTags } = filterByTags(articles, selectedTags)
  return (
    <RailSection {...sectionLabel('blog')}>
      <TagFilter allTags={tags} selectedTags={selectedTags} intersectingTags={intersectingTags} />
      <ul className={`divide-y border-y ${divider} divide-stack-line`}>
        {shown.map(article => (
          <BlogRow key={article.slug} article={article} />
        ))}
      </ul>
      {shown.length === 0 && (
        <p className={`py-4 text-sm ${faint}`}>No article carries every one of those tags.</p>
      )}
    </RailSection>
  )
}

/**
 * One Blog row. Its title takes the article title's shared name while a transition to or
 * from its own article runs, so the title morphs between the row and the article's rail.
 */
function BlogRow({ article }: { article: ArticleMeta }) {
  const path = articlePath(article.slug)
  const morphing = useViewTransitionState(path)
  return (
    <li className="page-motion-row grid gap-1 py-4 sm:grid-cols-[8rem_1fr_auto] sm:gap-6">
      <time dateTime={article.date} className={`text-sm ${faint}`}>
        {article.date.slice(0, 10)}
      </time>
      {/* w-fit: the morph's box hugs the text, not the whole grid cell. */}
      <Link
        to={path}
        viewTransition
        style={{ viewTransitionName: morphing ? ARTICLE_TITLE : undefined }}
        className={`w-fit ${link}`}
      >
        {article.title}
      </Link>
      <span className={`text-xs ${faint}`}>{article.tags?.slice(0, 2).join(' ')}</span>
    </li>
  )
}

/** A content section's rail label: its numeral from its place in the page, and its nav label. */
const sectionLabel = (id: SectionId) => ({
  id,
  numeral: sectionNumeral(id),
  title: sections.find(s => s.id === id)!.label,
})

/** One rail row. At least a screen tall, so a section's top can always reach the screen's top. */
export function RailSection({
  id,
  numeral,
  title,
  children,
}: {
  id: string
  numeral: string
  title: string
  children: React.ReactNode
}) {
  return (
    <section
      id={id}
      aria-labelledby={`${id}-title`}
      className="grid min-h-dvh grid-cols-1 gap-x-10 px-6 sm:px-12 md:grid-cols-[14rem_1fr]"
    >
      <div className="pt-16 md:sticky md:top-0 md:h-dvh md:py-24">
        <p aria-hidden="true" className="font-mono text-7xl font-light text-stack-numeral">
          {numeral}
        </p>
        <h2
          id={`${id}-title`}
          className="mt-2 text-sm font-semibold tracking-[0.2em] text-stack-strong uppercase"
        >
          {title}
        </h2>
      </div>
      <div className="min-w-0 py-12 md:py-24">{children}</div>
    </section>
  )
}
