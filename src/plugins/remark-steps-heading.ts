import type { Heading, Root, Nodes } from 'mdast'
import type { VFile } from 'vfile'

/**
 * Code Hike reads a block heading (`## !!steps Title`, `### !Title`) from its first text node
 * only and drops every later node. Inline code, emphasis or a link in the heading therefore
 * truncates the title without an error. This plugin turns that into a build error.
 */
export type MalformedStepsHeading = { text: string; nodeType: string; line: number; column: number }

/** Fails the build, with file:line:column, on the first malformed block heading in an MDX file. */
export function remarkStepsHeading() {
  return (tree: Root, file: VFile) => {
    const [first] = findMalformedStepsHeadings(tree)
    if (!first) return
    file.fail(
      `The block heading "${first.text.trim()}" holds a non-text node (${first.nodeType}). ` +
        'Code Hike keeps only the text before it, so the rest of the title would be dropped. ' +
        'Write the heading as plain text.',
      { line: first.line, column: first.column },
      'remark-steps-heading',
    )
  }
}

/** Block headings whose title holds any node other than one text node. */
export function findMalformedStepsHeadings(tree: Root): MalformedStepsHeading[] {
  const malformed: MalformedStepsHeading[] = []

  function walk(node: Nodes) {
    if (node.type === 'heading') {
      const offending = offendingChild(node)
      if (offending) {
        malformed.push({
          text: node.children.map(textOf).join(''),
          nodeType: offending.type,
          line: node.position?.start.line ?? 0,
          column: node.position?.start.column ?? 0,
        })
      }
      return
    }
    if ('children' in node) for (const child of node.children) walk(child)
  }

  walk(tree)
  return malformed
}

/** The first child that Code Hike would drop, or undefined for a plain heading. */
function offendingChild(heading: Heading): Heading['children'][number] | undefined {
  const [first] = heading.children
  if (first?.type !== 'text' || !first.value.trim().startsWith('!')) return undefined
  return heading.children.find(child => child.type !== 'text')
}

function textOf(node: Heading['children'][number]): string {
  if ('value' in node && typeof node.value === 'string') return node.value
  if ('children' in node) return node.children.map(textOf).join('')
  return ''
}
