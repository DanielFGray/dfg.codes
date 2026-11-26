import type { QueryClient } from "@tanstack/react-query";
import { Effect } from "effect";
import { client } from "#src/lib/discussion-client.js";
import { SendLikeInput, type Likes } from "#src/services/discussion.js";
import { initialVoteState, reduceVote, type VoteState } from "#src/lib/vote-machine.js";

const DEBOUNCE_MS = 1000;

// Controllers are keyed by their cache: one per slug per QueryClient, so a
// browser session and each server request's cache keep their controllers apart,
// and a server request's controllers are collected with its cache.
const controllersByCache = new WeakMap<QueryClient, Map<string, VoteController>>();

export function getVoteController(queryClient: QueryClient, slug: string): VoteController {
  let bySlug = controllersByCache.get(queryClient);
  if (!bySlug) {
    bySlug = new Map();
    controllersByCache.set(queryClient, bySlug);
  }
  let controller = bySlug.get(slug);
  if (!controller) {
    controller = new VoteController(queryClient, slug);
    bySlug.set(slug, controller);
  }
  return controller;
}

type Listener = () => void;

// A vote controller lives outside React so a write that is already in flight
// survives the component unmounting.
class VoteController {
  private readonly queryClient: QueryClient;
  private readonly slug: string;

  private state: VoteState = initialVoteState();
  private listeners = new Set<Listener>();
  private timer: ReturnType<typeof setTimeout> | null = null;
  // The confirmed count and allowance the component last reported, used to
  // compute the debounced write's target.
  private confirmed = 0;
  private max = 10;

  constructor(queryClient: QueryClient, slug: string) {
    this.queryClient = queryClient;
    this.slug = slug;
  }

  /** Current outstanding intent, for useSyncExternalStore. */
  getSnapshot = (): number => this.state.pending;

  /** Server render has no outstanding intent, so it always reads zero. */
  getServerSnapshot = (): number => 0;

  subscribe = (listener: Listener): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  private notify() {
    for (const listener of this.listeners) listener();
  }

  click(delta: 1 | -1, confirmed: number, max: number) {
    this.confirmed = confirmed;
    this.max = max;
    const result = reduceVote(this.state, { type: "click", delta, confirmed, max });
    this.state = result.state;
    this.notify();
    this.scheduleFlush();
  }

  private scheduleFlush() {
    if (this.timer !== null) clearTimeout(this.timer);
    this.timer = setTimeout(() => {
      this.timer = null;
      this.flush();
    }, DEBOUNCE_MS);
  }

  private flush() {
    const result = reduceVote(this.state, {
      type: "flush",
      confirmed: this.confirmed,
      max: this.max,
    });
    this.state = result.state;
    this.notify();
    if (result.send !== null) this.send(result.send);
  }

  private send(votes: number) {
    Effect.runPromise(
      client.sendLike({ payload: new SendLikeInput({ post: this.slug, requested_votes: votes }) }),
    ).then(
      (data) => this.onConfirmed(data),
      () => this.onFailed(),
    );
  }

  private onConfirmed(data: Likes) {
    this.queryClient.setQueryData<Likes>(["discussion", "likes", this.slug], data);
    const result = reduceVote(this.state, {
      type: "confirmed",
      count: data.max - data.available,
      max: data.max,
    });
    this.state = result.state;
    this.notify();
    if (result.send !== null) this.send(result.send);
  }

  private onFailed() {
    // Release the in-flight slot; the intent is still in pending and is resent
    // by the next click's flush.
    this.state = { ...this.state, inFlight: false, sentPending: 0 };
    this.notify();
  }
}
