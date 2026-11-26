import type { Root, Nodes } from 'mdast'
import type { MdxJsxFlowElement, MdxJsxTextElement } from 'mdast-util-mdx-jsx'
import type { VFile } from 'vfile'

/**
 * Code Hike hoists a fence whose info string has a lone `!` (`js ! file`) into the props of
 * the enclosing component. Outside these components nothing renders it, so the fence
 * disappears without an error. This plugin turns that into a build error.
 */
const HOISTING_COMPONENTS = new Set(['Scrollycoding', 'CodeWithTabs', 'Spotlight'])

export type StrayFence = { info: string; line: number; column: number }

/** Fences with a lone `!` marker that sit outside every hoisting component. */
export function findStrayBangFences(tree: Root): StrayFence[] {
  const stray: StrayFence[] = []

  function walk(node: Nodes, insideHoistingComponent: boolean) {
    if (node.type === 'code') {
      const info = [node.lang, node.meta].filter(Boolean).join(' ')
      if (!insideHoistingComponent && info.split(/\s+/).includes('!')) {
        stray.push({
          info,
          line: node.position?.start.line ?? 0,
          column: node.position?.start.column ?? 0,
        })
      }
      return
    }
    if (!('children' in node)) return
    const inside =
      insideHoistingComponent ||
      ((node.type === 'mdxJsxFlowElement' || node.type === 'mdxJsxTextElement') &&
        isHoistingComponent(node))
    for (const child of node.children) walk(child, inside)
  }

  walk(tree, false)
  return stray
}

function isHoistingComponent(element: MdxJsxFlowElement | MdxJsxTextElement): boolean {
  return element.name !== null && HOISTING_COMPONENTS.has(element.name)
}

/** Fails the build, with file:line:column, on the first stray fence in an MDX file. */
export function remarkStrayBangFence() {
  return (tree: Root, file: VFile) => {
    const [first] = findStrayBangFences(tree)
    if (!first) return
    file.fail(
      `The fence \`\`\`${first.info} is outside <Scrollycoding>, <CodeWithTabs> and <Spotlight>. ` +
        'Code Hike hoists a fence with a lone "!" into the enclosing component, so it would not render.',
      { line: first.line, column: first.column },
      'remark-stray-bang-fence',
    )
  }
}
