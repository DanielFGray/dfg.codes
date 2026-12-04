import type { Expression, ExportNamedDeclaration } from 'estree'
import type { Heading, Nodes, Root } from 'mdast'
import type { MdxjsEsm } from 'mdast-util-mdxjs-esm'
import type { TocEntry } from '../lib/article-meta.ts'

/**
 * Gives each article heading its id and exports the article's table of contents from the
 * MDX module as `export const headings: TocEntry[]`.
 *
 * Runs after Code Hike: Code Hike turns `## !!steps` headings into component props, so
 * the headings left in the tree are the ones the page renders.
 */
export function remarkHeadings() {
  return (tree: Root) => {
    tree.children.unshift(exportHeadings(collectHeadings(tree)))
  }
}

/**
 * Writes an id on every h2, h3 and h4 (the rendered heading reads it as its `id` prop) and
 * returns the h2 and h3 as table-of-contents entries, in document order. An id is the
 * slug of the heading's text; a repeated slug takes the next free `-1`, `-2` suffix, so
 * the first heading keeps the plain slug and every id in the article is unique.
 */
export function collectHeadings(tree: Root): TocEntry[] {
  const used = new Set<string>()
  const entries: TocEntry[] = []

  function walk(node: Nodes) {
    if (node.type === 'heading') {
      const { depth } = node
      if (depth !== 2 && depth !== 3 && depth !== 4) return
      const text = headingText(node)
      const id = uniqueSlug(slugify(text), used)
      node.data = { ...node.data, hProperties: { ...node.data?.hProperties, id } }
      if (depth !== 4) entries.push({ id, text, level: depth })
      return
    }
    if ('children' in node) node.children.forEach(walk)
  }

  walk(tree)
  return entries
}

/** The text a reader sees: inline code, emphasis and link text count; images and expressions do not. */
function headingText(node: Heading): string {
  const text = (child: Nodes): string => {
    if (child.type === 'text' || child.type === 'inlineCode') return child.value
    if (child.type === 'mdxTextExpression' || !('children' in child)) return ''
    return child.children.map(text).join('')
  }
  return text(node)
}

function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\w\s-]/g, '')
    .replace(/\s+/g, '-')
}

function uniqueSlug(slug: string, used: Set<string>): string {
  let id = slug
  for (let n = 1; used.has(id); n++) id = `${slug}-${n}`
  used.add(id)
  return id
}

function exportHeadings(entries: readonly TocEntry[]): MdxjsEsm {
  const declaration: ExportNamedDeclaration = {
    type: 'ExportNamedDeclaration',
    specifiers: [],
    attributes: [],
    source: null,
    declaration: {
      type: 'VariableDeclaration',
      kind: 'const',
      declarations: [
        {
          type: 'VariableDeclarator',
          id: { type: 'Identifier', name: 'headings' },
          init: { type: 'ArrayExpression', elements: entries.map(entryExpression) },
        },
      ],
    },
  }
  return {
    type: 'mdxjsEsm',
    value: '',
    data: { estree: { type: 'Program', sourceType: 'module', body: [declaration] } },
  }
}

function entryExpression(entry: TocEntry): Expression {
  return {
    type: 'ObjectExpression',
    properties: Object.entries(entry).map(([key, value]: [string, string | number]) => ({
      type: 'Property',
      kind: 'init',
      method: false,
      shorthand: false,
      computed: false,
      key: { type: 'Identifier', name: key },
      value: { type: 'Literal', value },
    })),
  }
}
