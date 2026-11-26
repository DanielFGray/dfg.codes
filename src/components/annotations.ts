import type { HighlightedCode } from 'codehike/code'

/** Extract a filename/label from a HighlightedCode's meta string */
export function getCodeblockLabel(cb: HighlightedCode): string {
  const meta = cb.meta || ''
  const parts = meta.split(/\s+/)
  const label = parts.find(p => p && !p.includes('='))
  return label || ''
}
