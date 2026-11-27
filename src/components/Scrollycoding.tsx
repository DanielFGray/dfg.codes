import { z } from 'zod/v4'
import { Selectable, SelectionProvider, useSelectedIndex } from 'codehike/utils/selection'
import { Block, HighlightedCodeBlock, parseRoot, parseProps } from 'codehike/blocks'
import { HighlightedCode, Pre } from 'codehike/code'
import { tokenTransitions } from '#src/components/token-transitions.js'
import { focus } from '#src/components/focus.js'
import { mark } from '#src/components/mark.js'
import { ReactNode, useMemo } from 'react'

// The MDX plugin highlights each step's code at build time (`syntaxHighlighting` in
// vite.config.ts), so the server HTML holds the highlighted panel.
const Schema = Block.extend({
  steps: z.array(Block.extend({ code: HighlightedCodeBlock })),
})

type Step = {
  title: string
  children: ReactNode
  code: HighlightedCode
}

/**
 * Root-level Scrollycoding component.
 * Use this when the entire page is a scrollycoding layout.
 * The content should use `## !!steps` syntax at the root of the MDX.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function Scrollycoding({ content: Content }: { content: any }) {
  const { steps } = useMemo(() => parseRoot(Content, Schema) as { steps: Step[] }, [Content])
  return <ScrollycodingInner steps={steps} />
}

/**
 * Inline Scrollycoding component.
 * Use this as `<Scrollycoding>...</Scrollycoding>` within MDX content.
 * Children should use `## !!steps` syntax.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function InlineScrollycoding(props: any) {
  const { steps } = useMemo(() => parseProps(props, Schema) as { steps: Step[] }, [props])
  return <ScrollycodingInner steps={steps} />
}

function ScrollycodingInner({ steps }: { steps: Step[] }) {
  // The step in the band from 50% to 60% of the viewport is selected. On a phone the code is
  // pinned above the steps, so the band must sit below it; one band serves both layouts.
  // From `md` the steps and code sit side by side and fill the article column (`full-bleed`).
  return (
    <SelectionProvider
      className="full-bleed flex flex-col gap-4 md:flex-row"
      rootMargin="-50% 0px -40% 0px"
    >
      <div className="prose mb-[50vh] min-w-0 flex-1 md:mt-32 md:ml-2 dark:prose-invert">
        {steps.map((step, i) => (
          <Selectable
            key={i}
            index={i}
            selectOn={['click', 'scroll']}
            className="mb-24 rounded border-l-4 border-primary-300 bg-primary-100 px-5 py-2 data-[selected=true]:border-secondary-500 dark:border-primary-600 dark:bg-primary-800 dark:data-[selected=true]:border-secondary-400"
          >
            <h2 className="mt-4 text-xl">{step.title}</h2>
            <div>{step.children}</div>
          </Selectable>
        ))}
      </div>
      {/* A phone pins the whole panel under the site nav; from md only its content sticks. */}
      <div className="sticky top-14 z-10 order-first max-h-[45vh] overflow-auto bg-primary-100 md:static md:order-none md:max-h-none md:w-1/2 md:overflow-visible dark:bg-primary-800">
        <div className="md:sticky md:top-16 md:overflow-auto">
          <CodePanel codes={steps.map(step => step.code)} />
        </div>
      </div>
    </SelectionProvider>
  )
}

/** The selected step's code. */
function CodePanel({ codes }: { codes: HighlightedCode[] }) {
  const [selectedIndex] = useSelectedIndex()
  return (
    <Pre
      code={codes[selectedIndex] ?? codes[0]}
      handlers={[focus, mark, tokenTransitions]}
      className="overflow-auto rounded-lg p-4 md:min-h-[40rem]"
    />
  )
}
