# Projects

The project list is every public repository of the site's owner that is neither a fork
nor archived (docs/design/timeline.md). It comes from a forge, and a change on the forge
reaches open pages within seconds.

## The forge

`Forge` (`server/projects/forge.ts`) is what the site needs from the host of its
repositories:

- `projects`: list the projects.
- `verifyWebhook(headers, body)`: tell a webhook delivery the forge signed from a forged
  one.

`GitHubForge` (`server/projects/github.ts`) is the one implementation. It lists the
repositories with the REST API and checks GitHub's `X-Hub-Signature-256: sha256=<hex>`,
an HMAC-SHA256 of the raw body under `GITHUB_WEBHOOK_SECRET`. Without that secret every
delivery is refused. `GITHUB_TOKEN`, when set, raises the REST rate limit.

A self-hosted forge (Forgejo) is a second layer of `Forge`. Forgejo signs the same way,
with the hex alone in `X-Forgejo-Signature`. Nothing outside the layer changes.

## From a push to an open page

1. The forge posts an event to `POST /api/forge/webhook` (`server/projects/routes.ts`).
2. A bad or missing signature gets 401. A good one gets 202 at once and asks the project
   cache for a fetch. The payload is never read: every event gets the same fetch.
3. The project cache (`server/projects/cache.ts`) fetches the list. Requests that come
   while a fetch is pending share it, so a burst of events costs one fetch. The cache
   also fetches every 30 minutes, in case a delivery was lost.
4. When the list differs from the one before, the cache replaces the projects in the
   search index (docs/design/search.md) and publishes the list. A list that did not change
   goes nowhere.
5. `GET /api/projects/events` is a Server-Sent Events stream. It sends the list the cache
   holds as soon as a page connects, then each new list, whole, as a `projects` event. A
   comment line every 15 seconds keeps proxies from closing the idle connection.
6. An open timeline (`useLiveProjects` in `src/lib/live-projects.ts`) listens on that
   stream. A list that differs from the one shown swaps in with the rows moment
   (`src/components/page-motion.ts`): rows slide and fade. Under reduced motion it swaps
   in at once. The page does not ask the server again.

The first event closes a gap: a list that changed between the page's render and the
stream's start still reaches the page.

The site runs as one process (docs/design/hosting.md), so the list is published on an
in-process `SubscriptionRef`, with no broker between the cache and the streams.

## Failures

A failed fetch keeps the list before it. With no list yet, the page says GitHub did not
answer. The cache holds that failure for 30 seconds: the first page view after that asks
again, as does the next webhook or the 30-minute fetch.

## Setting up the GitHub App

The webhook comes from a GitHub App on the owner's account, installed on all of its
repositories:

- Repository permissions: Metadata, read-only.
- Events: Repository (created, deleted, archived, unarchived, publicized, privatized,
  renamed, transferred, edited; GitHub sends `edited` when the topics, description or
  homepage change).
- Webhook URL: `https://<site>/api/forge/webhook`.
- Webhook secret: a random string, also set as `GITHUB_WEBHOOK_SECRET` on the site.

An instance the forge cannot reach (a private staging host) gets no deliveries and
keeps the 30-minute fetch.
