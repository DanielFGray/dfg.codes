// Social card and Person schema for the pages that are about the person.
// Canonical URLs use the name domain, which serves this app.
import { AVATAR_URL } from "#src/data/about.js";
import { articlePath } from "#src/lib/article-paths.js";

const SITE = 'https://danielfgray.com'
const SITE_NAME = 'Daniel F. Gray'
// For an article whose front matter has no description.
const DEFAULT_DESCRIPTION = 'Writing on software development, and a few posts on music, by Daniel F. Gray.'

// A search engine attaches the Person schema to the page it finds. The `sameAs` list
// ties the name domain to the other places the same person appears.
export const personSchema = {
  '@context': 'https://schema.org',
  '@type': 'Person',
  name: 'Daniel F. Gray',
  url: `${SITE}/`,
  image: `${AVATAR_URL}?s=480`,
  jobTitle: 'Software developer and music teacher',
  knowsAbout: ['Music', 'Web development', 'PostgreSQL', 'TypeScript'],
  sameAs: [
    'https://github.com/danielfgray',
    'https://twitter.com/danielfgray',
    'https://instagram.com/ukdrummerintx',
    'https://blog.danielfgray.com',
    'https://dfg.rocks',
  ],
}

// The social card is public/og.png, built by scripts/build-og-image.sh.
const CARD = { path: '/og.png', width: 1200, height: 630 }

type PageMetaInput = {
  title: string
  description: string
  /** The route's path, such as `/` or `/about`. */
  path: string
}

/**
 * The `meta` export for a route about the person: title, description, canonical link,
 * Open Graph and Twitter card tags, and the Person JSON-LD.
 *
 * Use: `export const meta = () => personMeta({ title, description, path: '/about' })`.
 */
export function personMeta(input: PageMetaInput) {
  return [...pageMeta(input, 'website'), { 'script:ld+json': personSchema }]
}

/**
 * The `meta` export for an article: the same tags as `personMeta` with `og:type`
 * `article`, titled "<title> - Daniel F. Gray", at `/blog/<slug>`. It carries no Person
 * schema: that belongs to the pages about the person.
 */
export function articleMeta({
  title,
  description,
  slug,
}: {
  title: string
  description?: string
  slug: string
}) {
  return pageMeta(
    {
      title: `${title} - ${SITE_NAME}`,
      description: description ?? DEFAULT_DESCRIPTION,
      path: articlePath(slug),
    },
    'article',
  )
}

function pageMeta({ title, description, path }: PageMetaInput, type: 'website' | 'article') {
  const url = new URL(path, SITE).href
  const image = new URL(CARD.path, SITE).href
  return [
    { title },
    { name: 'description', content: description },
    { tagName: 'link', rel: 'canonical', href: url },
    { property: 'og:type', content: type },
    { property: 'og:title', content: title },
    { property: 'og:description', content: description },
    { property: 'og:url', content: url },
    { property: 'og:site_name', content: SITE_NAME },
    { property: 'og:image', content: image },
    { property: 'og:image:width', content: String(CARD.width) },
    { property: 'og:image:height', content: String(CARD.height) },
    { name: 'twitter:card', content: 'summary_large_image' },
    { name: 'twitter:title', content: title },
    { name: 'twitter:description', content: description },
    { name: 'twitter:image', content: image },
  ]
}
