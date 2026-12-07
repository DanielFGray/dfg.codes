# Hosting: one process, one set of pools

The site runs as one Effect process (`server/site.ts`). It serves the discussion API
(`/api`), `/healthz`, the client files, and the React Router pages. Production
(`server/index.ts`) and development (`server/dev.ts`) run the same composition. They differ
only in the `Frontend` service, which finds the client files and the server build:

| | Client files | Server build |
|---|---|---|
| Production | `dist/client`, read from disk | `dist/server/index.js`, imported once |
| Development | Vite in middleware mode, with HMR on its own socket | `vite.ssrLoadModule('virtual:react-router/server-build')` for each request |

## Database pools

The process builds its database layer (`DatabaseLive`, `server/db.ts`) once. It holds two
pools:

| Pool | Login | Used for |
|---|---|---|
| `ApiPool` (stompbox) | the API login (`AUTH_DATABASE_URL`) | every request query, in a transaction switched to the visitor role, so row-level security applies |
| `OwnerPool` (stompbox) | the migration login (`DATABASE_URL`), the owner | signing in and sessions (it writes `hidden.sessions`, which the visitor cannot reach), and replacing the search index (docs/design/search.md) |

The layer also builds stompbox's `Visitor`, which checks the database roles at startup and
fails the server if they break stompbox's role contract. Each `/api` handler that queries runs in
`Visitor.run`: one transaction on `ApiPool`, switched to the visitor role. Before the
handler runs, the request middleware (`server/discussion/api.ts`) reads the session cookie and
binds two things for `Visitor.run`:

- `RequestSession`, the session's cookie id, which `Visitor.run` binds to `my.session_id`
  for `auth.current_session_id()`;
- `RequestSettings`, the request's headers and client address (`dfgcodes.headers`,
  `dfgcodes.ip_address`), which the like functions read to tell anonymous likers apart.

The schema comes from graphile-migrate, not stompbox delivery, so `Visitor` gets an empty
`Features` list.

The `/api` routes and every page loader use that one build. A page loader does not open a connection of its own. It calls the API
through `InProcessApi` (`server/inProcessApi.ts`), a typed client that answers each call
with the API's own web handler in the same process, on the same services. So a loader's
call takes the same path as a browser's `/api` request: request context, the visitor-role
switch that row-level security reads, and error decoding.

The client does not forward the browser's cookies or address. Every loader call runs as an
anonymous visitor, so a loader reads only what any visitor may read. A loader that needs
the reader's session must first forward the request's cookies, as effect-web-template's
`makeRequestCookies` does.

Code under `src/` holds no Effect runtime with a database layer. A module-level runtime
there would open a second set of pools.

## Load context

React Router passes a load context to every loader. The server builds it for each request
with `makeLoadContext(api)` (`src/lib/discussion.server.ts`). A loader reads the client
with `context.get(discussionApi)`.

The server takes `makeLoadContext` from the build (`build.entry.module`), not from its own
import of the module, because `src/entry.server.tsx` re-exports it. A context key matches
only the object that the routes imported, and the server's import of the module is a
different copy from the build's.

Prerendered routes (`/blog/:slug`) render at build time, when no server exists. Their
loaders, and the root loader, must not read the load context.

## Development

`bun run dev` starts `server/dev.ts` with `--conditions=development`, the flag that
`react-router dev` adds itself, so that React Router resolves its development build. Vite's
HMR socket listens on its default port, 24678, so two dev hosts on one machine collide
there.

`react-router dev` alone does not run this site: it passes loaders no load context, and the
home loader fails with "No value found for context".
