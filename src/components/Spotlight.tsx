import { z } from 'zod/v4'
import { Selectable, SelectionProvider, useSelectedIndex } from 'codehike/utils/selection'
import { Block, CodeBlock, parseProps } from 'codehike/blocks'
import { HighlightedCode, Pre, RawCode } from 'codehike/code'
import { tokenTransitions } from '#src/components/token-transitions.js'
import { focus } from '#src/components/focus.js'
import { mark } from '#src/components/mark.js'
import { PlainCode, useHighlighted } from '#src/components/useHighlighted.js'
import { useMemo, type ReactNode } from 'react'

const Schema = Block.extend({
  steps: z.array(Block.extend({ code: CodeBlock })),
})

type Step = { title: string; children: ReactNode; code: RawCode }

/**
 * A row of step buttons with the selected step's code below.
 * Use as `<Spotlight>` in MDX; each step is a `## !!steps Title` block holding
 * one code block.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function Spotlight(props: any) {
  const { steps } = useMemo(() => parseProps(props, Schema) as { steps: Step[] }, [props])
  const raw = useMemo(() => steps.map(step => step.code), [steps])
  const highlighting = useHighlighted(raw)

  if (highlighting.status === 'loading') {
    return (
      <div className="flex h-96 items-center justify-center">
        <div className="text-lg text-primary-500">Loading code...</div>
      </div>
    )
  }

  const codes = highlighting.status === 'ready' ? highlighting.codes : null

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
      <SpotlightCode raw={raw} codes={codes} />
    </SelectionProvider>
  )
}

/** The selected step's code; `codes` is null when highlighting failed. */
function SpotlightCode({ raw, codes }: { raw: RawCode[]; codes: HighlightedCode[] | null }) {
  const [selectedIndex] = useSelectedIndex()
  const className = 'my-0 overflow-auto rounded-none p-4'
  return (
    <div className="overflow-hidden rounded-lg border border-primary-200 bg-[var(--ch-16)] shadow-md dark:border-primary-700/30">
      {codes ? (
        <Pre
          code={codes[selectedIndex] ?? codes[0]}
          handlers={[tokenTransitions, focus, mark]}
          className={className}
        />
      ) : (
        <PlainCode code={raw[selectedIndex] ?? raw[0]} className={className} />
      )}
    </div>
  )
}
