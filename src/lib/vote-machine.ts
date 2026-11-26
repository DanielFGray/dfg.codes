// The pure decision logic for star votes. The component owns the confirmed
// count in the query cache and passes it into each event, so this module tracks
// only the outstanding intent and the ordering of writes.

export const MAX_VOTES = 10

export type VoteState = {
  /** Signed clicks not yet confirmed by the server: displayed = confirmed + pending. */
  pending: number
  /** A write is awaiting its response. */
  inFlight: boolean
  /** The pending delta the in-flight write carried. */
  sentPending: number
}

export type VoteEvent =
  | { type: 'click'; delta: 1 | -1; confirmed: number; max: number }
  | { type: 'flush'; confirmed: number; max: number }
  | { type: 'confirmed'; count: number; max: number }

export type VoteResult = {
  state: VoteState
  /** Absolute vote count to write, or null when there is nothing to send. */
  send: number | null
}

export function initialVoteState(): VoteState {
  return { pending: 0, inFlight: false, sentPending: 0 }
}

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n))

export function reduceVote(state: VoteState, event: VoteEvent): VoteResult {
  if (event.type === 'click') {
    // Clamp the intended count to [0, max]; a negative pending means the user
    // un-clicked below the confirmed count, which is a pending correction.
    const pending =
      clamp(event.confirmed + state.pending + event.delta, 0, event.max) - event.confirmed
    return { state: { ...state, pending }, send: null }
  }
  if (event.type === 'flush') {
    // Only one write is in flight per slug; a flush while one is pending
    // coalesces into it and the response drains the remainder.
    if (state.inFlight || state.pending === 0) return { state, send: null }
    const target = clamp(event.confirmed + state.pending, 0, event.max)
    return { state: { ...state, inFlight: true, sentPending: state.pending }, send: target }
  }
  // The server applied the in-flight write. Whatever intent arrived after it
  // remains pending and is sent next; an older response can no longer
  // overwrite a newer click count because only one write is ever in flight.
  const pending = state.pending - state.sentPending
  if (pending !== 0) {
    const target = clamp(event.count + pending, 0, event.max)
    return { state: { pending, inFlight: true, sentPending: pending }, send: target }
  }
  return { state: { pending: 0, inFlight: false, sentPending: 0 }, send: null }
}
