import { redirect } from 'react-router'
import { getArticleMeta, getArticleImporter, type ArticleComponent } from '../lib/articles'
import { articleMeta } from '../lib/person-meta'
import { ArticleLayout } from '../components/ArticleLayout'
import { Code } from '../components/Code'
import { InlineScrollycoding } from '../components/Scrollycoding'
import { CodeWithTabs } from '../components/CodeWithTabs'
import { Spotlight } from '../components/Spotlight'
import { LinkedHeading, type HeadingProps } from '../components/article/headings'
import type { Route } from './+types/article'
import { lazy, Suspense, type ComponentType, type LazyExoticComponent } from 'react'

// Lazy-loaded heavy components — only fetched when an article actually uses them
const LazyEditor = lazy(() => import('../components/Editor'))
const LazyAdventure = lazy(() =>
  import('../components/adventure/context').then(m => ({ default: m.Adventure })),
)
const LazyAdventureCode = lazy(() =>
  import('../components/adventure/AdventureCode').then(m => ({ default: m.AdventureCode })),
)
const LazyPick = lazy(() => import('../components/adventure/Pick').then(m => ({ default: m.Pick })))
const LazyVariant = lazy(() =>
  import('../components/adventure/Variant').then(m => ({ default: m.Variant })),
)

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function withSuspense(Component: ComponentType<any>) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return function SuspenseWrapper(props: any) {
    return (
      <Suspense fallback={null}>
        <Component {...props} />
      </Suspense>
    )
  }
}

// MDX components available in articles
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const mdxComponents: Record<string, any> = {
  Code,
  Scrollycoding: InlineScrollycoding,
  CodeWithTabs,
  Spotlight,
  Editor: withSuspense(LazyEditor),
  Adventure: withSuspense(LazyAdventure),
  AdventureCode: withSuspense(LazyAdventureCode),
  Pick: withSuspense(LazyPick),
  Variant: withSuspense(LazyVariant),
  h2: (props: HeadingProps) => <LinkedHeading as="h2" {...props} />,
  h3: (props: HeadingProps) => <LinkedHeading as="h3" {...props} />,
  h4: (props: HeadingProps) => <LinkedHeading as="h4" {...props} />,
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const lazyArticles = new Map<string, LazyExoticComponent<ArticleComponent>>()

async function loadArticle(slug: string) {
  const importer = getArticleImporter(slug)
  if (importer) {
    await importer()
  }
}

function getArticleComponent(slug: string): LazyExoticComponent<ArticleComponent> | undefined {
  if (!lazyArticles.has(slug)) {
    const importer = getArticleImporter(slug)
    if (importer) {
      lazyArticles.set(slug, lazy(importer))
    }
  }

  return lazyArticles.get(slug)
}

// Posts that became a course on dfg.rocks. A 301 tells browsers and search engines the move is permanent.
const COURSE_URL = 'https://dfg.rocks/courses/b923f9a1-ae77-4daa-b434-67a06a8435a9'
const movedToCourse = new Set(['beginning-drums', 'rudimental-permutations'])

export async function loader({ params }: Route.LoaderArgs) {
  const { slug } = params
  if (!slug) {
    throw new Response('Not Found', { status: 404 })
  }
  if (movedToCourse.has(slug)) {
    throw redirect(COURSE_URL, 301)
  }
  const article = getArticleMeta(slug)
  const importer = getArticleImporter(slug)
  if (!article || !importer) {
    throw new Response('Not Found', { status: 404 })
  }
  // The table of contents is in the loader data, so the server HTML has it and the rail
  // does not wait for the lazy article body.
  const { headings } = await importer()
  return { meta: article, headings }
}

export async function clientLoader({ params, serverLoader }: Route.ClientLoaderArgs) {
  const data = await serverLoader()
  if (params.slug) await loadArticle(params.slug)
  return data
}
// Load MDX chunk before hydration so the client matches pre-rendered HTML
clientLoader.hydrate = true as const

export function meta({ loaderData }: Route.MetaArgs) {
  if (!loaderData) return [{ title: 'Not Found - Daniel F. Gray' }]
  return articleMeta(loaderData.meta)
}

export default function ArticlePage({ loaderData }: Route.ComponentProps) {
  const article = loaderData.meta
  const Content = getArticleComponent(article.slug)

  if (!Content) {
    return <div>Article content not found</div>
  }

  return (
    <ArticleLayout meta={article} headings={loaderData.headings}>
      <Suspense fallback={null}>
        <Content components={mdxComponents} />
      </Suspense>
    </ArticleLayout>
  )
}
