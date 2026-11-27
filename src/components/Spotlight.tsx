import { z } from 'zod/v4'
import { Selectable, SelectionProvider, useSelectedIndex } from 'codehike/utils/selection'
import { Block, HighlightedCodeBlock, parseProps } from 'codehike/blocks'
import { HighlightedCode, Pre } from 'codehike/code'
import { tokenTransitions } from '#src/components/token-transitions.js'
import { focus } from '#src/components/focus.js'
import { mark } from '#src/components/mark.js'
import { useMemo, type ReactNode } from 'react'

// The MDX plugin highlights each step's code at build time (`syntaxHighlighting` in
// vite.config.ts), so the server HTML holds the highlighted code.
const Schema = Block.extend({
  steps: z.array(Block.extend({ code: HighlightedCodeBlock })),
})

type Step = { title: string; children: ReactNode; code: HighlightedCode }

/**
 * A row of step buttons with the selected step's code below.
 * Use as `<Spotlight>` in MDX; each step is a `## !!steps Title` block holding
 * one code block.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function Spotlight(props: any) {
  const { steps } = useMemo(() => parseProps(props, Schema) as { steps: Step[] }, [props])
  return (
    <SelectionProvider className="full-bleed not-prose flex flex-col gap-4 px-4 sm:px-8">
      <div className="flex flex-wrap gap-2">
        {steps.map((step, i) => (
          <Selectable
            key={i}
            index={i}
            selectOn={['click']}
            className="cursor-pointer rounded-md border border-primary-700 bg-primary-900 px-4 py-2 text-primary-300 transition-colors hover:bg-primary-800 data-[selected=true]:border-secondary-400 data-[selected=true]:text-primary-50"
          >
            <div className="prose prose-sm prose-invert">
              {step.title}
              {step.children}
            </div>
          </Selectable>
        ))}
      </div>
      <SpotlightCode codes={steps.map(step => step.code)} />
    </SelectionProvider>
  )
}

/** The selected step's code. */
function SpotlightCode({ codes }: { codes: HighlightedCode[] }) {
  const [selectedIndex] = useSelectedIndex()
  return (
    <div className="overflow-hidden rounded-lg border border-primary-200 bg-[var(--ch-16)] shadow-md dark:border-primary-700/30">
      <Pre
        code={codes[selectedIndex] ?? codes[0]}
        handlers={[tokenTransitions, focus, mark]}
        className="my-0 overflow-auto rounded-none p-4"
      />
    </div>
  )
}
