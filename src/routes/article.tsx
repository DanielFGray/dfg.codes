import { redirect } from 'react-router'
import { use } from 'react'
import { getArticleMeta, loadArticle } from '../lib/articles'
import { articleMeta } from '../lib/person-meta'
import { ArticleLayout } from '../components/ArticleLayout'
import { Code } from '../components/Code'
import { InlineScrollycoding } from '../components/Scrollycoding'
import { CodeWithTabs } from '../components/CodeWithTabs'
import { Spotlight } from '../components/Spotlight'
import { Editor } from '../components/Editor'
import { Adventure } from '../components/adventure/context'
import { AdventureCode } from '../components/adventure/AdventureCode'
import { Pick } from '../components/adventure/Pick'
import { Variant } from '../components/adventure/Variant'
import { LinkedHeading, type HeadingProps } from '../components/article/headings'
import type { Route } from './+types/article'

// MDX components available in articles. None of them suspends while it renders: a
// Suspense boundary around prose makes the server stream that prose after the rest of the
// page. The editor renders a static placeholder and loads its heavy client by itself.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const mdxComponents: Record<string, any> = {
  Code,
  Scrollycoding: InlineScrollycoding,
  CodeWithTabs,
  Spotlight,
  Editor,
  Adventure,
  AdventureCode,
  Pick,
  Variant,
  h2: (props: HeadingProps) => <LinkedHeading as="h2" {...props} />,
  h3: (props: HeadingProps) => <LinkedHeading as="h3" {...props} />,
  h4: (props: HeadingProps) => <LinkedHeading as="h4" {...props} />,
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
  const module = loadArticle(slug)
  if (!article || !module) {
    throw new Response('Not Found', { status: 404 })
  }
  // The table of contents is in the loader data, so the server HTML has it. Awaiting the
  // module here also lets the page render the body without suspending.
  const { headings } = await module
  return { meta: article, headings }
}

/**
 * On a client navigation, loads the article chunk with the data, so the page commits with
 * its body.
 *
 * It does not run on hydration (no `clientLoader.hydrate`): the page reads the module
 * itself. A hydrating clientLoader would make the router treat the first load as a
 * navigation that ends when the chunk arrives, and ScrollRestoration would then put back
 * the scroll position saved when it began, undoing any scroll made before.
 */
export async function clientLoader({ params, serverLoader }: Route.ClientLoaderArgs) {
  const { slug } = params
  const [data] = await Promise.all([serverLoader(), slug ? loadArticle(slug) : undefined])
  return data
}

export function meta({ loaderData }: Route.MetaArgs) {
  if (!loaderData) return [{ title: 'Not Found - Daniel F. Gray' }]
  return articleMeta(loaderData.meta)
}

/**
 * The body renders from the module the loader awaited, in the same pass as the layout.
 * Hydration starts the import here instead and waits for it with the server HTML in
 * place, since no Suspense boundary sits between the body and the root.
 */
export default function ArticlePage({ loaderData }: Route.ComponentProps) {
  const article = loaderData.meta
  const module = loadArticle(article.slug)
  if (!module) {
    return <div>Article content not found</div>
  }
  const { default: Content } = use(module)

  return (
    <ArticleLayout meta={article} headings={loaderData.headings}>
      <Content components={mdxComponents} />
    </ArticleLayout>
  )
}
