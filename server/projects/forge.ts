import { Context, type Effect, Schema } from 'effect'
import type { Headers } from 'effect/http'

import type { Project } from '../../src/services/projects.js'

/** The forge could not answer the projects list. The message is fixed text; the cause is logged. */
export class ForgeError extends Schema.TaggedError<
  ForgeError,
  {
    readonly brand: unique symbol
  }
>()('ForgeError', { message: Schema.String }) {}

/**
 * Where the site's projects live: the forge that hosts the owner's repositories. It lists
 * them, and it tells a webhook delivery it sent from a forged one. GitHub is the one
 * implementation (github.ts); a self-hosted forge is another layer of this service.
 */
export class Forge extends Context.Service<
  Forge,
  {
    /**
     * Every public repository of the site's owner that is neither a fork nor archived, as
     * a project. The owner hides a repository from the site by archiving it.
     */
    readonly projects: Effect.Effect<readonly Project[], ForgeError>
    /**
     * Whether `body` carries the forge's signature in `headers`, made with the webhook
     * secret the site and the forge share. False when no secret is configured.
     */
    readonly verifyWebhook: (headers: Headers.Headers, body: Uint8Array) => Effect.Effect<boolean>
  }
>()('dfg.codes/forge') {}
