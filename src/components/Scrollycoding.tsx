import { z } from 'zod/v4'
import { Selectable, SelectionProvider, useSelectedIndex } from 'codehike/utils/selection'
import { Block, CodeBlock, parseRoot, parseProps } from 'codehike/blocks'
import { HighlightedCode, Pre, RawCode } from 'codehike/code'
import { tokenTransitions } from '#src/components/token-transitions.js'
import { focus } from '#src/components/focus.js'
import { mark } from '#src/components/mark.js'
import { PlainCode, useHighlighted } from '#src/components/useHighlighted.js'
import { ReactNode, useMemo } from 'react'

const Schema = Block.extend({
  steps: z.array(Block.extend({ code: CodeBlock })),
})

type Step = {
  title: string
  children: ReactNode
  code: RawCode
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
    <SelectionProvider className="flex gap-4" rootMargin={{ top: 200, height: 100 }}>
      <div className="prose mb-[90vh] ml-2 mt-32 flex-1 dark:prose-invert">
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
      <div className="w-[40vw] max-w-xl bg-primary-100 dark:bg-primary-800">
        <div className="sticky top-16 overflow-auto">
          <CodePanel raw={raw} codes={codes} />
        </div>
      </div>
    </SelectionProvider>
  )
}

/** The selected step's code; `codes` is null when highlighting failed. */
function CodePanel({ raw, codes }: { raw: RawCode[]; codes: HighlightedCode[] | null }) {
  const [selectedIndex] = useSelectedIndex()
  const className = 'min-h-[40rem] overflow-auto rounded-lg p-4'

  if (!codes) return <PlainCode code={raw[selectedIndex] ?? raw[0]} className={className} />
  return (
    <Pre
      code={codes[selectedIndex] ?? codes[0]}
      handlers={[focus, mark, tokenTransitions]}
      className={className}
    />
  )
}
