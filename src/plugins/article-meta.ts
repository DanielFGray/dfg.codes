import { type Plugin } from 'vite'
// @effect-diagnostics-next-line nodeBuiltinImport:off -- a Vite plugin's resolveId/load hooks run synchronously, outside any Effect runtime
import * as fs from 'fs'
// @effect-diagnostics-next-line nodeBuiltinImport:off -- a Vite plugin's resolveId/load hooks run synchronously, outside any Effect runtime
import * as path from 'path'
import { Schema } from 'effect'
import readingTime from 'reading-time'
import { parse as parseYaml } from 'yaml'
import { Frontmatter, type ArticleMeta } from '../lib/article-meta.ts'

const VIRTUAL_ID = 'virtual:article-meta'
const RESOLVED_ID = '\0' + VIRTUAL_ID

/** Serves `virtual:article-meta`: one validated `ArticleMeta` record per MDX file in src/content. */
export function articleMeta(): Plugin {
  const contentDir = path.join(process.cwd(), 'src/content')

  return {
    name: 'article-meta',
    resolveId(id) {
      if (id === VIRTUAL_ID) return RESOLVED_ID
    },
    load(id) {
      if (id !== RESOLVED_ID) return
      const meta = buildArticleMeta(contentDir)
      return `export default ${JSON.stringify(meta)}`
    },
  }
}

const decodeFrontmatter = Schema.decodeUnknownSync(Frontmatter)

function buildArticleMeta(contentDir: string): ArticleMeta[] {
  if (!fs.existsSync(contentDir)) return []

  return fs
    .readdirSync(contentDir)
    .filter(f => f.endsWith('.mdx'))
    .map(file => readArticleMeta(file, fs.readFileSync(path.join(contentDir, file), 'utf-8')))
}

/** Builds one article's record from its file name and raw MDX text; throws naming the file when the frontmatter breaks the contract. */
export function readArticleMeta(file: string, raw: string): ArticleMeta {
  try {
    const { data, body } = splitFrontmatter(raw)
    const stats = readingTime(stripMarkup(body))
    return Object.assign(decodeFrontmatter(data), {
      slug: file.replace(/\.mdx$/, ''),
      readingTime: Math.ceil(stats.minutes),
      wordCount: stats.words,
    })
  } catch (cause) {
    // lib ES2020 has no ErrorOptions, so attach the cause by hand.
    throw Object.assign(new Error(`Invalid frontmatter in src/content/${file}: ${String(cause)}`), {
      cause,
    })
  }
}

export function splitFrontmatter(raw: string): { data: unknown; body: string } {
  const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/)
  if (!match) return { data: {}, body: raw }
  return { data: parseYaml(match[1]), body: raw.slice(match[0].length) }
}

/** Drops what a reader does not read: imports, fenced code and JSX tags. */
function stripMarkup(body: string): string {
  return body
    .replace(/^import\s.+$/gm, '')
    .replace(/```[\s\S]*?```/g, '')
    .replace(/<[^>]+>/g, '')
}
