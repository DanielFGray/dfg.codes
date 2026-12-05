import { createContext, useContext, useCallback, useMemo, useState, type ReactNode } from 'react'
import { useSearchParams } from 'react-router'
import { InRail } from '../article/rail-slot'
import { ChoiceDock, RailChoices } from './ChoiceDock'
import { useDocked } from './useDocked'

type DimensionDef = Record<string, string[]>

type AdventureContextValue = {
  /** Current choices for each dimension, e.g. { server: "express", db: "postgres" } */
  choices: Record<string, string>
  /** Update a single dimension's choice */
  setChoice: (dimension: string, value: string) => void
  /** Dimension definitions: name → available options */
  dimensions: DimensionDef
  /** A <Pick> reports its element here, which marks where the article introduces a choice. */
  introduce: (dimension: string, el: HTMLElement) => () => void
  /**
   * The choices the reader has scrolled past the introduction of, plus any the article
   * never introduces. The dock and the rail offer these.
   */
  docked: ReadonlySet<string>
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
 *
 * Each choice is offered inline by the article's own <Pick>. Once the reader scrolls past
 * that introduction, the choice joins a dock: the rail from `md` up, a corner of the
 * screen on a phone. So the controls arrive as the reader meets them.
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

  const [introductions] = useState(() => new Map<string, Set<HTMLElement>>())
  const introduce = useCallback(
    (dimension: string, el: HTMLElement) => {
      const els = introductions.get(dimension) ?? new Set()
      els.add(el)
      introductions.set(dimension, els)
      return () => {
        els.delete(el)
      }
    },
    [introductions],
  )
  const docked = useDocked(dimensions, introductions)

  const value = useMemo(
    () => ({ choices, setChoice, dimensions, introduce, docked }),
    [choices, setChoice, dimensions, introduce, docked],
  )

  return (
    <AdventureContext.Provider value={value}>
      <InRail>
        <RailChoices />
      </InRail>
      <ChoiceDock className="fixed right-4 bottom-4 z-40 flex flex-col items-end gap-2 md:hidden" />
      {children}
    </AdventureContext.Provider>
  )
}
