import { createContext, useContext, useCallback, useMemo, type ReactNode } from 'react'
import { useSearchParams } from 'react-router'
import { StickyPicker } from './StickyPicker'

type DimensionDef = Record<string, string[]>

type AdventureContextValue = {
  /** Current choices for each dimension, e.g. { server: "express", db: "postgres" } */
  choices: Record<string, string>
  /** Update a single dimension's choice */
  setChoice: (dimension: string, value: string) => void
  /** Dimension definitions: name → available options */
  dimensions: DimensionDef
}

const AdventureContext = createContext<AdventureContextValue | null>(null)

export function useAdventure() {
  const ctx = useContext(AdventureContext)
  if (!ctx) throw new Error('useAdventure must be used inside <Adventure>')
  return ctx
}

function choicesFromSearch(
  dimensions: DimensionDef,
  params: URLSearchParams,
): Record<string, string> {
  const result: Record<string, string> = {}
  for (const [dim, options] of Object.entries(dimensions)) {
    const fromUrl = params.get(dim)
    result[dim] = fromUrl && options.includes(fromUrl) ? fromUrl : options[0]
  }
  return result
}

/**
 * Provides dimension state for a "choose your adventure" post.
 * Choices are derived from the router's search params, so the server render and the
 * browser agree, deep links work, and Back/Forward restore earlier choices. A pick
 * replaces the current entry and keeps the scroll position; other params stay.
 */
export function Adventure({
  dimensions,
  children,
}: {
  dimensions: DimensionDef
  children: ReactNode
}) {
  const [searchParams, setSearchParams] = useSearchParams()
  const choices = useMemo(
    () => choicesFromSearch(dimensions, searchParams),
    [dimensions, searchParams],
  )

  const setChoice = useCallback(
    (dimension: string, value: string) => {
      setSearchParams(
        prev => {
          const next = new URLSearchParams(prev)
          next.set(dimension, value)
          return next
        },
        { replace: true, preventScrollReset: true },
      )
    },
    [setSearchParams],
  )

  const value = useMemo(
    () => ({ choices, setChoice, dimensions }),
    [choices, setChoice, dimensions],
  )

  return (
    <AdventureContext.Provider value={value}>
      <StickyPicker />
      {children}
    </AdventureContext.Provider>
  )
}
