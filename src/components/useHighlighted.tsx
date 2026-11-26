import { highlight, type HighlightedCode, type RawCode } from 'codehike/code'
import { useEffect, useState } from 'react'

/** The site theme: github light and dark through the CSS variables in index.css. */
const THEME = 'github-from-css'

export type Highlighting =
  | { status: 'loading' }
  | { status: 'ready'; codes: HighlightedCode[] }
  | { status: 'failed' }

type Settled = { raw: RawCode[]; outcome: HighlightedCode[] | null }

/**
 * Highlights code blocks on the client with the site theme.
 * `raw` must keep its identity between renders (memoize it): a new array starts a new highlight.
 * A failed highlight settles as `failed`, so the caller can show the raw code.
 */
export function useHighlighted(raw: RawCode[]): Highlighting {
  const [settled, setSettled] = useState<Settled | null>(null)

  useEffect(() => {
    let cancelled = false
    Promise.all(raw.map(code => highlight(code, THEME))).then(
      codes => {
        if (!cancelled) setSettled({ raw, outcome: codes })
      },
      (error: unknown) => {
        console.error('Code highlighting failed; showing plain code.', error)
        if (!cancelled) setSettled({ raw, outcome: null })
      },
    )
    return () => {
      cancelled = true
    }
  }, [raw])

  // Results for an earlier `raw` count as still loading.
  if (settled?.raw !== raw) return { status: 'loading' }
  return settled.outcome ? { status: 'ready', codes: settled.outcome } : { status: 'failed' }
}

/** Unhighlighted code, shown when highlighting failed. */
export function PlainCode({ code, className }: { code: RawCode; className?: string }) {
  return (
    <pre className={className}>
      <code>{code.value}</code>
    </pre>
  )
}
