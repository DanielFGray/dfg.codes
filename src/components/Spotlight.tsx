import { z } from 'zod/v4'
import { Selectable, SelectionProvider, useSelectedIndex } from 'codehike/utils/selection'
import { Block, CodeBlock, parseProps } from 'codehike/blocks'
import { HighlightedCode, Pre, RawCode, highlight } from 'codehike/code'
import { tokenTransitions } from '#src/components/token-transitions.js'
import { focus } from '#src/components/focus.js'
import { mark } from '#src/components/mark.js'
import { useEffect, useMemo, useState, type ReactNode } from 'react'

const Schema = Block.extend({
  steps: z.array(Block.extend({ code: CodeBlock })),
})

type Step<Code> = { title: string; children: ReactNode; code: Code }

/**
 * A row of step buttons with the selected step's code below.
 * Use as `<Spotlight>` in MDX; each step is a `## !!steps Title` block holding
 * one code block.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function Spotlight(props: any) {
  const { steps } = useMemo(() => parseProps(props, Schema) as { steps: Step<RawCode>[] }, [props])
  const [highlighted, setHighlighted] = useState<Step<HighlightedCode>[] | null>(null)

  useEffect(() => {
    let cancelled = false
    Promise.all(steps.map((step) => highlight(step.code, 'github-from-css'))).then((codes) => {
      if (!cancelled) setHighlighted(steps.map((step, i) => ({ ...step, code: codes[i] })))
    })
    return () => {
      cancelled = true
    }
  }, [steps])

  if (!highlighted) {
    return (
      <div className="flex h-96 items-center justify-center">
        <div className="text-lg text-gray-500">Loading code...</div>
      </div>
    )
  }

  return (
    <SelectionProvider className="full-bleed not-prose flex flex-col gap-4 px-4 sm:px-8">
      <div className="flex flex-wrap gap-2">
        {highlighted.map((step, i) => (
          <Selectable
            key={i}
            index={i}
            selectOn={['click']}
            className="cursor-pointer rounded-md border border-zinc-700 bg-zinc-900 px-4 py-2 text-zinc-300 transition-colors hover:bg-zinc-800 data-[selected=true]:border-secondary-400 data-[selected=true]:text-white"
          >
            <div className="prose prose-sm dark:prose-invert">
              {step.title}
              {step.children}
            </div>
          </Selectable>
        ))}
      </div>
      <SpotlightCode steps={highlighted} />
    </SelectionProvider>
  )
}

function SpotlightCode({ steps }: { steps: Step<HighlightedCode>[] }) {
  const [selectedIndex] = useSelectedIndex()
  const code = (steps[selectedIndex] ?? steps[0]).code
  return (
    <div className="overflow-hidden rounded-lg border border-primary-200 bg-[var(--ch-16)] shadow-md dark:border-primary-700/30">
      <Pre
        code={code}
        handlers={[tokenTransitions, focus, mark]}
        className="my-0 overflow-auto rounded-none p-4"
      />
    </div>
  )
}
