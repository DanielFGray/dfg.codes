# dfg.codes

A React Router site with a comments-and-likes backend ("discussion"): an Effect
server on Postgres in `server/`, migrations in `migrations/`.

## Setup and database

- A new checkout (a `git worktree add`, a fresh clone): `bun run setup`. It
  installs, writes `.env`, runs `ops dev db up` and migrates. It never resets a
  database.
- The dev databases are shared on the ops cluster: `dfg_codes_dev` with
  `_shadow` and `_test`. `ops dev db up` (`bun run db:up`) provisions them and
  writes their URLs to `.env`; `bun run db:exec` opens psql.
- `bun run db:latest` migrates. `bun run db:reset` erases the schema of
  `dfg_codes_dev` (it is not a database drop), so run it only on purpose.
- Never run `ops dev db drop` or `ops dev db reset` on `dfg_codes_dev` from agent
  work. `bun run test:api` resets only the `_test` databases.
- `bun run dev` runs server/dev.ts: the site's one process with Vite. Design (one
  runtime, one set of pools, loader load context): docs/design/hosting.md.

## Previewing changes

After a change the user can see, commit it, push the branch to `cynic`, and run
`ops stage .`, which signs off that pushed branch and deploys it to the tailnet staging
instance. Then give the user the staging URL, or the URL of a running `bun run dev`. The
user allows this branch push and restage without asking; a push to `main` releases, and
still needs the user.

## Backend reference

The backend follows ~/build/effect-web-template. Before you add or change a
backend pattern (config, HTTP server, database access, errors, sessions, rate
limits, Valkey, realtime, worker, tests), read how the template does it and do
the same. The app depends on `@danielfgray/stompbox` (~/build/stompbox; package.json
pins the version) for queries (`/db`), request transactions as the visitor role
(`/visitor`) and HTTP failure handling (`/http`, `/http/server`): use those, not copies
of the template's files.

When the template has no pattern for what you need, stop and ask the user
which way to go: prove the pattern in this app and then port it to the
template, or design it in effect-web-template first. Either way, file the
effect-web-template task, and add a `tasks blocks` edge from the task that
comes first to the one that follows.

## Learning more about Effect

This repository uses the Effect Typescript library.

Before writing any Effect code, first read `node_modules/effect/AGENTS.md`
**completely**, and follow the links in the file when required.

If you need to learn more about particular Effect apis and concepts that the
guide doesn't cover, search through the source code in `node_modules/effect/src`.

Verification: `bun run typecheck` (tsc patched with Effect diagnostics,
TS377xxx), `bun run lint` (oxlint --type-aware, effecttsgo/* rules),
`bun run prepare` (re-patches tsc and oxlint; runs on every install).

