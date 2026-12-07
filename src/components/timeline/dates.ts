// Every timeline date is formatted in UTC. The server and the browser can sit in different
// time zones, and a date that renders differently on each breaks hydration.

const formatter = (options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', ...options })

const monthDay = formatter({ month: 'short', day: 'numeric' })
const full = formatter({ month: 'short', day: 'numeric', year: 'numeric' })

/** "Nov 20" */
export const formatMonthDay = (iso: string) => monthDay.format(new Date(iso))
/** "Nov 20, 2026" */
export const formatFull = (iso: string) => full.format(new Date(iso))
/** The UTC year of an ISO date. */
export const yearOf = (iso: string) => Number(iso.slice(0, 4))

/** "2016–2026", "2026" when every year is the same, or null for no years. */
export function yearSpan(years: readonly number[]): string | null {
  if (years.length === 0) return null
  const first = Math.min(...years)
  const last = Math.max(...years)
  return first === last ? String(first) : `${first}–${last}`
}
