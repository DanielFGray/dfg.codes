import { z } from 'zod/v4'
import { Block, HighlightedCodeBlock } from 'codehike/blocks'
import { HighlightedCode, Pre } from 'codehike/code'
import { useSelectedIndex } from 'codehike/utils/selection'
import { tokenTransitions } from '#~/components/token-transitions.js'
import { focus } from '#~/components/focus.js'
import { mark } from '#~/components/mark.js'
import { type ReactNode } from 'react'

// The MDX plugin highlights each step's code at build time (`syntaxHighlighting` in
// vite.config.ts), so the server HTML holds the highlighted panel.
export const Schema = Block.extend({
  steps: z.array(Block.extend({ code: HighlightedCodeBlock })),
})

export type Step = {
  title: string
  children: ReactNode
  code: HighlightedCode
}

// The order does not change the HTML: focus stays ahead of mark in the line stack, and
// tokenTransitions only adds pre and token attributes that the other two never set.
const handlers = [focus, mark, tokenTransitions]

/** The selected step's code. */
export function CodePanel({ codes, className }: { codes: HighlightedCode[]; className: string }) {
  const [selectedIndex] = useSelectedIndex()
  return <Pre code={codes[selectedIndex] ?? codes[0]} handlers={handlers} className={className} />
}
