import { describe, expect, test } from 'vitest'
import { initialVoteState, reduceVote, type VoteState } from './vote-machine'

// Drive the machine the way the component does: a click updates state with no
// write, a flush (debounce fire or unmount flush) emits the write, and a
// confirmed event is the response. `apply` folds a sequence and returns the
// writes the machine asked for, in order.
function apply(events: Parameters<typeof reduceVote>[1][]): {
  state: VoteState
  writes: number[]
} {
  let state = initialVoteState()
  const writes: number[] = []
  for (const event of events) {
    const result = reduceVote(state, event)
    state = result.state
    if (result.send !== null) writes.push(result.send)
  }
  return { state, writes }
}

describe('reduceVote', () => {
  test('a burst of clicks coalesces into one write of the final count', () => {
    const confirmed = 0
    const max = 10
    const { state, writes } = apply([
      { type: 'click', delta: 1, confirmed, max },
      { type: 'click', delta: 1, confirmed, max },
      { type: 'click', delta: 1, confirmed, max },
      { type: 'flush', confirmed, max },
    ])
    expect(writes).toEqual([3])
    expect(state).toEqual({ pending: 3, inFlight: true, sentPending: 3 })
  })

  test('rapid clicks while a response is pending are not lost', () => {
    const max = 10
    let { state, writes } = apply([
      { type: 'click', delta: 1, confirmed: 0, max },
      { type: 'click', delta: 1, confirmed: 0, max },
      { type: 'click', delta: 1, confirmed: 0, max },
      { type: 'flush', confirmed: 0, max },
    ])
    expect(writes).toEqual([3])

    // Two more clicks land while the write for 3 is in flight.
    const r1 = reduceVote(state, { type: 'click', delta: 1, confirmed: 0, max })
    state = r1.state
    const r2 = reduceVote(state, { type: 'click', delta: 1, confirmed: 0, max })
    state = r2.state

    // A flush during flight coalesces (no write).
    const r3 = reduceVote(state, { type: 'flush', confirmed: 0, max })
    state = r3.state
    expect(r3.send).toBeNull()

    // The stale response (count 3) arrives, then the drain sends the newer 5.
    const r4 = reduceVote(state, { type: 'confirmed', count: 3, max })
    state = r4.state
    expect(r4.send).toBe(5)

    const r5 = reduceVote(state, { type: 'confirmed', count: 5, max })
    expect(r5.state).toEqual({ pending: 0, inFlight: false, sentPending: 0 })
    expect(r5.send).toBeNull()
  })

  test('an out-of-order earlier response cannot overwrite a newer count', () => {
    // Simulate the old failure: two writes in flight, the older response
    // landing last. The machine only ever has one write in flight, so the
    // earlier write is never sent until the first settles.
    const max = 10
    const first = reduceVote(initialVoteState(), { type: 'click', delta: 1, confirmed: 0, max })
    const flush = reduceVote(first.state, { type: 'flush', confirmed: 0, max })
    expect(flush.send).toBe(1)
    expect(flush.state.inFlight).toBe(true)

    // Clicks that arrive while that write is pending never trigger a second
    // concurrent write.
    const more = reduceVote(flush.state, { type: 'click', delta: 1, confirmed: 0, max })
    const coalesced = reduceVote(more.state, { type: 'flush', confirmed: 0, max })
    expect(coalesced.send).toBeNull()
  })

  test('decrementing below the confirmed count corrects with a follow-up write', () => {
    const max = 10
    let { state } = apply([
      { type: 'click', delta: 1, confirmed: 0, max },
      { type: 'click', delta: 1, confirmed: 0, max },
      { type: 'click', delta: 1, confirmed: 0, max },
      { type: 'flush', confirmed: 0, max },
    ])
    // Un-click once while the write for 3 is in flight.
    const dec = reduceVote(state, { type: 'click', delta: -1, confirmed: 0, max })
    state = dec.state
    expect(state.pending).toBe(2)

    // Response confirms 3; the correction to 2 is sent next.
    const confirmed = reduceVote(state, { type: 'confirmed', count: 3, max })
    expect(confirmed.send).toBe(2)
    expect(confirmed.state.pending).toBe(-1)

    const settled = reduceVote(confirmed.state, { type: 'confirmed', count: 2, max })
    expect(settled.state).toEqual({ pending: 0, inFlight: false, sentPending: 0 })
  })

  test('clicks clamp to the vote allowance', () => {
    const max = 10
    let state = initialVoteState()
    for (let i = 0; i < 20; i++) {
      state = reduceVote(state, { type: 'click', delta: 1, confirmed: 0, max }).state
    }
    expect(state.pending).toBe(10)
    const flush = reduceVote(state, { type: 'flush', confirmed: 0, max })
    expect(flush.send).toBe(10)
  })

  test('a flush with nothing outstanding sends no write (navigation with no pending timer)', () => {
    const result = reduceVote(initialVoteState(), { type: 'flush', confirmed: 0, max: 10 })
    expect(result.send).toBeNull()
  })
})
