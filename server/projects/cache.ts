import { OwnerPool } from '@danielfgray/stompbox/visitor'
import {
  Cache,
  Context,
  Duration,
  Effect,
  Exit,
  Layer,
  Option,
  Queue,
  Schema,
  Stream,
  SubscriptionRef,
} from 'effect'

import { ProjectList, type Project } from '../../src/services/projects.js'
import { replaceProjects } from '../search/write.js'
import { Forge, ForgeError } from './forge.js'

/** How long a list stands before the cache asks the forge again, when no webhook came. */
const Backstop = Duration.minutes(30)

/**
 * The project list from the forge. The latest list the forge gave stands until a newer
 * one lands: a webhook asks for a fetch (`refresh`), and the cache also fetches every 30
 * minutes, in case a delivery was lost. A list that differs from the one before replaces
 * the projects in the search index and goes out on `changes`. A failed fetch keeps the
 * list before it. With no list yet, `get` fails, and holds that failure for 30 seconds
 * before a call asks the forge again.
 */
export class ProjectsCache extends Context.Service<
  ProjectsCache,
  {
    /** The latest list; the first call fetches it. */
    readonly get: Effect.Effect<readonly Project[], ForgeError>
    /** The latest list as soon as there is one, then each list that differs from it. */
    readonly changes: Stream.Stream<readonly Project[]>
    /**
     * Asks for a fetch and returns at once. Requests that come while a fetch is pending
     * share it, so a burst of webhooks costs one fetch.
     */
    readonly refresh: Effect.Effect<void>
  }
>()('dfg.codes/cache/ProjectsCache', {
  make: Effect.gen(function* () {
    const forge = yield* Forge
    const owner = yield* OwnerPool
    const latest = yield* SubscriptionRef.make(Option.none<readonly Project[]>())
    const sameList = Schema.toEquivalence(ProjectList)

    // A failed index write is logged and the list still lands, since the page does not
    // need the index.
    const land = (list: readonly Project[]) =>
      Effect.gen(function* () {
        const previous = yield* SubscriptionRef.get(latest)
        if (Option.isSome(previous) && sameList(previous.value, list)) return
        yield* replaceProjects(list).pipe(
          Effect.provideService(OwnerPool, owner),
          Effect.catchCause(cause => Effect.logWarning('project search index not replaced', cause)),
        )
        yield* SubscriptionRef.set(latest, Option.some(list))
      })
    const fetch = forge.projects.pipe(Effect.tap(land))

    // Only the first list comes through this cache: once one has landed, `get` reads it.
    // The cache shares one fetch among the requests that wait for it, and holds a
    // failure for 30 seconds so a forge that is down is not asked on every page view.
    const first = yield* Cache.makeWith(() => fetch, {
      capacity: 1,
      timeToLive: exit => (Exit.isFailure(exit) ? Duration.seconds(30) : Duration.infinity),
    })
    const get = SubscriptionRef.get(latest).pipe(
      Effect.flatMap(
        Option.match({
          onSome: Effect.succeed,
          onNone: () => Cache.get(first, 'projects'),
        }),
      ),
    )

    const wanted = yield* Queue.sliding<void>(1)
    yield* Effect.forkScoped(
      Effect.forever(
        Effect.race(Queue.take(wanted), Effect.sleep(Backstop)).pipe(
          Effect.andThen(fetch),
          Effect.catchTag('ForgeError', error =>
            Effect.logWarning('project list not refreshed', error),
          ),
        ),
      ),
    )

    return {
      get,
      changes: SubscriptionRef.changes(latest).pipe(
        Stream.filter(Option.isSome),
        Stream.map(list => list.value),
      ),
      refresh: Effect.asVoid(Queue.offer(wanted, undefined)),
    }
  }),
}) {
  static readonly layer = Layer.effect(this, this.make)
}
