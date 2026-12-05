import { Selectable, SelectionProvider } from 'codehike/utils/selection'
import { parseProps } from 'codehike/blocks'
import { CodePanel, Schema, Step } from '#~/components/steps.js'
import { useMemo } from 'react'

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
      <div className="overflow-hidden rounded-lg border border-primary-200 bg-[var(--ch-16)] shadow-md dark:border-primary-700/30">
        <CodePanel
          codes={steps.map(step => step.code)}
          className="my-0 overflow-auto rounded-none p-4"
        />
      </div>
    </SelectionProvider>
  )
}
