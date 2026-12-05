import { createContext, useContext, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

/**
 * A spot in the article rail, above the contents, that the article's own components may
 * fill with `<InRail>`. The layout offers the spot without knowing what goes in it.
 *
 * What goes in renders in the browser only: the spot is a DOM node, which the server
 * render does not have.
 */
export function RailSlotProvider({ children }: { children: ReactNode }) {
  const slot = useState<HTMLElement | null>(null)
  return <RailSlotContext.Provider value={slot}>{children}</RailSlotContext.Provider>
}

/** Where `<InRail>` content appears. */
export function RailSlot({ className }: { className?: string }) {
  const [, setSlot] = useContext(RailSlotContext) ?? []
  return <div ref={setSlot} className={className} />
}

/** Renders its children in the rail's slot, or nowhere outside an article. */
export function InRail({ children }: { children: ReactNode }) {
  const [slot] = useContext(RailSlotContext) ?? []
  return slot ? createPortal(children, slot) : null
}

const RailSlotContext = createContext<
  [HTMLElement | null, (el: HTMLElement | null) => void] | null
>(null)
