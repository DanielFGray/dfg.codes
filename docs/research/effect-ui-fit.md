# Effect UI fit: what in this blog is hard to replace

Read on 2026-12-06. Effect is 4.2.0 (`node_modules/effect/package.json:4`). Every `effect/ui` module is marked unstable (`node_modules/effect/AGENTS.md:438-440`). Paths below starting `ui/` mean `node_modules/effect/src/ui/`. `ai-docs/` means `node_modules/effect/ai-docs/src/90_ui/`. `sb/` means the root of the stompbox repository.

## Bottom line

- Move first: the plain pages (about, uses, projects, blog list, legacy redirect, music redirect). They are markup plus loader data. Effect UI has typed routes, head tags, server rendering, hydration and lazy route chunks for them.
- The article body blocks a full move. Articles are MDX (Markdown plus React components and `import`/`export`). Effect UI has Markdown with "islands", not MDX. It parses no JSX, no `import`, no `export`, and no raw HTML (`ui/html/MarkdownParser.ts:277`, `ui/html/Markdown.ts:1-12`). All 23 articles would need a rewrite of their embedded components.
- Second blocker: the code features. Code Hike (build-time highlighting plus scrollytelling and token animation) has no Effect UI counterpart. Effect UI's Markdown `CodeBlock` carries only language and text (`ai-docs/09_server/30_markdown.ts`, `CodeBlock` override), and no highlighter exists in `ui/` (grep for highlight/shiki found only kit keyboard "highlight" state, not syntax colouring).
- Third blocker: the live Editor (CodeMirror, WebContainer, console). It needs browser-only widgets. That works in client-side Effect UI through a "mount" (a hook that hands a real DOM element to a library), but stompbox LiveView cannot run mounts at all.
- The Effect backend (`server/`) does not change in either path. Effect UI does not need it replaced.
- Nothing in this repo or in the knowledgebase app uses `effect/ui` today (search of both: only a mention in knowledgebase's `docs/ui-plan.md`). Knowledgebase renders with Solid (`knowledgebase/app/src/entry.tsx:1-3`), so it is no example. Unconfirmed: whether any app anywhere uses it in production.

## Terms

- SSR: the server sends finished HTML, so crawlers and first paint work before JS runs.
- Hydration: the browser JS attaches to that HTML instead of rebuilding it.
- Island: a small interactive piece inside otherwise static content.
- Mount: Effect UI's way to hand a real DOM element to a third-party library (`ai-docs/07_browser/10_mounts.ts`).
- LiveView (stompbox): the server runs the Effect UI tree and sends DOM edits over a WebSocket. The browser runs only a small applier (`sb/docs/liveview/wire-protocol.md:11-18`).

## The four facts

### 1. SSR and hydration: yes, in client-side Effect UI

- `HtmlServer.renderToHtml` renders a component tree to HTML that `HtmlHydrate.hydrate` hydrates (`ui/html/HtmlServer.ts:1-3`).
- It fetches query data once per key, waits until nothing is in flight or a time `budget` ends, then serialises once. It does not stream (`ui/html/HtmlServer.ts:5-9`). React Router here streams (`src/entry.server.tsx:46-77`).
- No Command runs on the server. Only query-watch subscriptions run. `onMount` work waits for the client (`ui/html/HtmlServer.ts:5-8`).
- A routed app is served through `HttpRouter` with `layerHttp`. It answers 404, 301 and 302, and renders each URL (`ui/html/HtmlServerHttp.ts:28-52`). This fits this site, which already runs one Effect process (`docs/design/hosting.md:3-4`).
- A Vite plugin renders in dev and can prerender pages at build time into `.html` files (`ui/html/HtmlServerVite.ts:1-30`).
- Hydration adopts the server's DOM and Models (`ui/html/HtmlHydrate.ts:2-4`; `ai-docs/09_server/LLMS.md:3-5`).
- Before JS runs, a page is full HTML with the document head. A budget miss renders the loading Model, and the client fetches the rest (`ui/html/HtmlServer.ts:19-21`).

### 1b. SSR under stompbox LiveView: partly

- The wire protocol document says `HtmlServer`'s markup cannot be reused, because of its comment markers. The wire host serialises its own tree, with `data-lv` ids (`sb/docs/liveview/wire-protocol.md:307-317`).
- The gateway serves an SSR page, and the page holds `__lv = {session, root, gen, ...}` (`sb/src/liveview/server/Gateway.ts:5-7`). So a no-JS visitor sees HTML. The page is interactive only after the WebSocket connects.
- The server keeps the session alive about 60 seconds for the client to join (`sb/docs/liveview/wire-protocol.md:866`). Per-page SSR session cost is unconfirmed at scale.
- Do not count on the doc alone. It says SSR adoption was a "design" step in part (`wire-protocol.md:5-6` marks some sections as not yet in code). Code does show `Paint`, `Join`, `gen`, `seq` (`sb/src/liveview/server/Entity.ts:7-12`).

### 2. Routing, head tags, code splitting, view transitions

- Routing: yes. `Route.union` parses and prints typed URLs. The root keeps the route in its Model (`ai-docs/08_routing/LLMS.md:1-4`). `BrowserRouter` intercepts links, scrolls, saves scroll position, and announces route changes (`ui/html/BrowserRouter.ts:1-40`). Hash links work.
- Head and meta: yes. `Head.title` and `Head.titleTemplate`, plus `HtmlHead.meta`, `link`, JSON-LD, `lang` and `<html>`/`<body>` attributes. Descendants override ancestors, and the server prints the result (`ui/html/HtmlHead.ts:1-30`). This replaces React Router's `meta` export (`src/routes/article.tsx:70-73`).
- Code splitting per route: yes. `Component.lazy("Name", () => import(...))` puts a page in its own chunk, with a fallback and `preload`. A served lazy child keeps the server's nodes while its module loads (`ai-docs/02_composition/60_code-splitting.ts`; `ui/internal/hydrateRun.ts:242`). Link-intent prefetch is documented there too.
- View transitions: yes, with a different model. A message handler returns `$.viewTransition(types)`. The host calls `document.startViewTransition` when the API exists (`ui/html/internal/dom.ts:796-805`; `ai-docs/08_routing/20_view-transitions.ts`). Your CSS keys off `:active-view-transition-type(...)`. A named shared element uses `viewTransitionName`.
  - Gap: this site's "open" moment glides one title into a rail heading by a shared name that exists on both pages (`src/components/page-motion.ts:1-16`). Effect UI documents a card morph by name inside one component, not across a page swap. Unconfirmed that it works across routes the way React Router's `useViewTransitionState` does.
  - Gap: the theme wipe starts its own transition outside routing. That is plain browser JS and needs no framework.
- LiveView: no. `viewTransition` is "do not provide in v0" (`sb/docs/liveview/wire-protocol.md:109`) and the host has none (`sb/src/liveview/server/Host.ts:136-139`, no `viewTransition` member). `head` is title-only in v0 (`wire-protocol.md:101`; `Wire.ts` has no head op: unconfirmed in code, doc only). I found no client-side route or history handling in `sb/src/liveview/client/`. Navigation would be full page loads or server-driven DOM swaps. That is unconfirmed.

### 3. MDX articles

- No MDX-to-Effect-UI path exists. What exists is Markdown: CommonMark, GFM tables, strikethrough, task lists, and island directives `::Name` and `:::Name` (`ui/html/Markdown.ts:1-12`; `ui/html/MarkdownParser.ts:5`).
- `MarkdownVite` compiles `.md` imports to JSON at build time, so no parser ships to the browser (`ui/html/Markdown.ts:6-9`). Frontmatter is supported.
- Raw HTML becomes literal text (`ui/html/MarkdownParser.ts:277`). There is no JSX and no `import`/`export` in documents. Attributes on islands are checked by a Schema (`ai-docs/09_server/30_markdown.ts`).
- Evidence of how much this app uses MDX features:
  - Components used in articles: `<Code` 19 uses in 5 files, `<CodeWithTabs` 19 in 5, `<Editor` 23 in 5, `<Variant` 21 in 1, `<Scrollycoding` 7 in 3, `<Adventure` 6 in 1, `<Pick` 2 in 1, `<Spotlight` 1 in 1 (rg over `src/content/*.mdx`).
  - Real component imports inside articles: `src/content/backend-faq.mdx:9` (HostingProviders) and `src/content/postgres-auth.mdx:10` (Callout). Other `import` lines counted by grep sit in code fences.
  - Custom remark plugins in the build: stray-bang fence, steps heading, headings, article meta (`vite.config.ts:6-9`) and Code Hike's remark/recma (`vite.config.ts:5`). Each would need a port or removal.
- Verdict: articles become Markdown with islands. Prose, headings, tables and plain fenced code port. The components become islands with attribute-only props. Children-as-JSX props (`<Scrollycoding>` steps, `<CodeWithTabs>` blocks, `<Variant>` branches) have no direct form. A `:::` container island gets its rendered Markdown as `content`, which can stand in for children, but nested structure and code-block props need redesign.
- LiveView can render the same Markdown, since it runs the same Effect UI tree. Islands that need mounts cannot (see below).

### 4. Third-party libraries the app uses for features

From `package.json` and imports in `src/`:

| Library | Used for | Where | Effect UI answer |
|---|---|---|---|
| `react`, `react-dom`, `react-router` | everything: rendering, routing, loaders | all of `src/` | `effect/ui` core, `Router`, `HtmlServerHttp` |
| `@mdx-js/rollup`, `@mdx-js/react` | MDX articles | `vite.config.ts:4` | Markdown islands (partial, see 3) |
| `codehike` | build-time syntax highlighting, code blocks, scrollytelling selection, token animation | `src/components/Code.tsx:1`, `steps.tsx:2`, `Scrollycoding.tsx:1`, `token-transitions.tsx:1-6`, `focus.tsx:1`, `CodeWithTabs.tsx:1-2`, `vite.config.ts:5` | none found. Highlighter, annotations, selection by scroll and token morph all missing |
| `codemirror` plus 4 `@codemirror/lang-*`, `@codemirror/state/view/commands` | live code Editor | `src/components/Editor/EditorClient.tsx:2-9` | mount (`ai-docs/07_browser/10_mounts.ts` uses a CodeMirror-style editor as its example) |
| `@webcontainer/api`, `coi-serviceworker` | run Node code in the browser | `src/node-preview-entry.ts:1`, `Editor/WebContainerPreview.tsx` | mount; also needs cross-origin isolation headers (`server/cross-origin.ts`, `vite.config.ts:22-26`) |
| `react-inspector` | console value tree | `Editor/InlineConsole.tsx:2` | no equivalent; rewrite as an Effect UI view (a React library cannot run inside Effect UI) |
| `react-aria`, `react-aria-components` | tabs, menu, popover, toggle group, sortable table, split-pane separator | `CodeWithTabs.tsx:3`, `article/SectionMenu.tsx:1`, `TagFilter.tsx:3`, `HostingProviders.tsx` (Table, Column, Row, Cell, sort), `adventure/ChoiceDock.tsx:11`, `Editor/PreviewTerminal.tsx:2-3` (`useMove`, `useSeparator`) | kit has `Tabs`, `Menu`, `Popover`, `ToggleGroup`, `Toggle`, `Dialog`, `SortableList`, `VirtualGrid` (`ui/kit/`). No `Table`, no splitter or `useMove` equivalent found in `ui/kit/` |
| `@tanstack/react-query` | comments, auth, star votes cache and mutations | `src/lib/comments.tsx:7`, `StarThisPost.tsx:3`, `lib/vote-controller.ts:1` | `effect/ui` `Query` (queries, optimistic writes: `AGENTS.md:445`) |
| `clsx`, `tailwind-variants`, Tailwind, `@tailwindcss/typography`, `@catppuccin/palette` | styling | throughout | CSS only; unaffected. `h.x.class(...)` takes class strings |
| `s-ago`, `reading-time` | relative dates, read time | `Comments.tsx:2`, `lib/articles` | plain functions; unaffected |
| `react-helmet-async`, `express`, `elysia` etc. | appear in grep over `src/` but sit in article code samples (unconfirmed per file; not feature deps) | `src/content` | n/a |
| `alphatab` helpers | `src/lib/alphatab-utils.ts` uses observers (grep) | no direct package dep in `package.json`; unconfirmed whether live | n/a |

## Verdict table

Verdict key: easy, work (what work), blocked (what blocks). (a) is client-side Effect UI with SSR and hydration. (b) is stompbox LiveView.

| Surface | What it does | Depends on | (a) Client Effect UI | (b) LiveView |
|---|---|---|---|---|
| App shell, root layout, 404/error page | html shell, head, theme no-flash script, error page | `src/root.tsx`, `ErrorPage.tsx`, `lib/theme.ts` | easy. `HtmlHead` covers lang/meta; `layerHttp` answers 404. The inline no-flash script must go in the document template | work. Head is title-only in v0 (`wire-protocol.md:101`), and `<html>` attributes and meta must come from the SSR page, not ops |
| Routing (`src/routes.ts`: 7 routes plus layout) | typed URLs, redirects | React Router | easy. `Route.union`, 301s supported (`HtmlServerHttp.ts:41-45`). Legacy `/articles/:slug` 301 maps to a redirect route | work. No client router found in `sb/src/liveview/client/`. Links would be full loads. Unconfirmed |
| About, uses, music, legacy-articles | static text, redirects | loaders | easy | easy for SSR; the page works with links as full loads |
| Projects page | list from GitHub, cached in server (`server/projects/*`) | loader calls API in process (`docs/design/hosting.md:36-45`) | work. Replace the loader with `Query` fed by the same API; SSR waits for the budget | work. The server can call the services directly; no browser data fetch needed. Easiest case for LiveView |
| Timeline landing page | posts and projects by year, ranked activity | `src/components/timeline/*` | easy. Pure view over data; `entries.ts` is already pure and tested | easy |
| Blog list with tag filter | filter rows, URL search state, sliding rows | `TagFilter.tsx` (react-aria ToggleButtonGroup), `page-motion` rows moment | work. `Router.patchSearch` keeps filter in URL; kit `ToggleGroup` replaces the button group. Row slide needs `viewTransitionName` per row | work. Filtering is a round trip per click (wire protocol §12 measures ~one RTT per interaction). The slide animation is blocked: no `viewTransition` |
| Article page layout, rail, table of contents, scroll spy | sticky rail, headings list, section menu | `ArticleLayout.tsx`, `article/*`, react-aria Menu | work. Scroll spy needs an observer; do it in a mount (`IntersectionObserver` in `article/useScrollSpy.ts`). Menu from kit `Menu` | blocked for scroll spy: it needs `IntersectionObserver` in the browser and `runsMounts` is false (`Host.ts:138`). The rest is easy |
| MDX article body (23 files) | prose plus components | `@mdx-js/rollup`, Code Hike remark/recma, custom remark plugins | blocked as MDX; work as Markdown. Convert 23 files; port the custom remark steps; no JSX or imports (`MarkdownParser.ts:277`) | same as (a). The Markdown renders server-side |
| `<Code>` block | highlighted code with line focus/annotations | Code Hike highlight at build time | blocked by missing highlighter. Work: add a highlighter (for example run Code Hike or Shiki at build time in a Markdown plugin) and a view for tokens | same; token view is fine because it is plain HTML |
| `<CodeWithTabs>` | tabs of code blocks | Code Hike blocks, react-aria Tabs | work. Kit `Tabs` plus a code-block island; needs the highlighter above | work. Kit Tabs state lives on the server, one RTT per tab switch |
| `<Scrollycoding>` and `<Spotlight>` | scroll selects a step; code morphs between steps | Code Hike `SelectionProvider`, `Selectable`, `calculateTransitions` (`token-transitions.tsx:1-6`), IntersectionObserver `rootMargin` (`Scrollycoding.tsx:43`) | blocked on component code (Code Hike is React-only) and highlighter. Work: rebuild selection with an IntersectionObserver mount and the token morph with the Web Animations API (`element.animate`, `token-transitions.tsx:34`) in a mount | blocked: needs observers and `element.animate` in the browser (no mounts) and a per-scroll round trip would be unusable |
| `<Editor>` (CodeMirror, console, browser preview) | live code editing and running | CodeMirror (`EditorClient.tsx:2-9`), WebContainer, react-inspector, react-aria `useMove` splitter, COOP/COEP headers | work. CodeMirror in a mount is the documented pattern (`ai-docs/07_browser/10_mounts.ts`). WebContainer also fits a mount. Console tree and splitter need rewrites. Keeps the static placeholder for SSR (`Editor/EditorPlaceholder.tsx`) | blocked: `runsMounts: false` (`Host.ts:138`); wire doc lists mounts, refs, focus, canvas, drag and file upload as outside v0 (`wire-protocol.md:112-113`, `788-790`). Editor state per keystroke would also cost a round trip each |
| `<Adventure>`, `<Pick>`, `<Variant>`, docked choices | branching article content with a sticky dock | `adventure/*`, react-aria in `ChoiceDock.tsx:11`, a React context | work. State is a Model; variants are messages. Needs islands with Markdown children (`:::`) | work. Pure state, easy on the server. Dock stickiness needs CSS only. Check `useDocked.ts` (observer; unconfirmed) |
| Comments | list, post, reply, delete, scroll to linked comment, sign-in link | `Comments.tsx` (443 lines), `lib/comments.tsx`, `@tanstack/react-query`, Effect API | work. Rewrite as component with `Query` and `Form`; scroll-to-hash via router hash scrolling (`BrowserRouter.ts:35`) | work. Server calls the services directly; each keystroke in a controlled input is one trip (doc measured typing risk, `wire-protocol.md:800`) |
| Stars / likes with optimistic votes | click counts, coalesced writes | `StarThisPost.tsx`, `lib/vote-machine.ts` (pure reducer, `vote-machine.ts:1-40`), react-query cache | easy. The reducer maps straight to `update`; `Query` has optimistic writes | easy server-side, but optimistic UI is not possible: every click waits one round trip. Debounce coalescing moves to the server |
| GitHub sign-in | OAuth redirect, session cookie | `server/discussion/auth.ts`, `server/services/auth.ts` | easy. It is a plain link to `/api` and a server flow. Unchanged | easy. Same |
| Page views counter | beacon on route change | `PageViews.tsx`, `server/page-views.ts` | easy. A subscription or Command on route change | easy: server sees each navigation |
| Page transitions | open/return/rows/theme moments | `page-motion.ts` (134 lines) + `page-motion.css`, React Router `viewTransition`, `useViewTransitionState` | work. Rebuild with `$.viewTransition(types)` and shared `viewTransitionName`. Cross-route shared title morph: unconfirmed | blocked: no `viewTransition` in the host (`wire-protocol.md:109`). Theme wipe still works as plain client JS only if a client script exists (it does not by default) |
| Theme toggle | dark mode, no-flash | `lib/theme.ts` | easy. Small client Command or inline script | work. Pure client concern; needs a small hand-written script outside the tree |
| Backend: discussion API, DB, auth, tracing | Effect HTTP API on Postgres | `server/`, stompbox `/db`, `/http` | unchanged. `layerHttp` joins the same `HttpRouter` as the API (`ai-docs/09_server/LLMS.md:6-7`: "next to a JSON API on one `HttpRouter`") | unchanged; the server tree can call services without HTTP |
| Dev and build tooling | Vite, typegen, e2e (`playwright`) | `@react-router/dev`, `vite.config.ts` | work. `HtmlServerVite` plugin replaces the React Router plugin; MDX plugin dropped; `ssr.noExternal` setup (`HtmlServerVite.ts`) | work. Gateway uses Bun's WebSocket (`Gateway.ts:2`), outside Vite |

## What could move first

1. Static pages plus the timeline and the blog list (without sliding rows).
2. Comments, stars and sign-in (the app's real interactivity; pure state, no browser widgets).
3. Article prose as Markdown with simple islands.

## What blocks a full move, in order

1. MDX is not supported. All 23 articles need conversion, and `import`/children-as-JSX components need redesign.
2. No syntax highlighter or Code Hike equivalent. The code blocks, tabs, scrollytelling and token animation all depend on it.
3. Editor stack (CodeMirror, WebContainer, inspector, splitter): possible only client-side, through mounts. LiveView cannot do it.
4. Page-transition parity across routes is unconfirmed even client-side; LiveView has no `viewTransition`.
5. Stability: `effect/ui` is unstable and LiveView is a spike (`wire-protocol.md:3-5`).

## Not confirmed from source

- Cross-route shared-element view transitions (title glide) in Effect UI.
- Whether `Component.lazy` works with the server's one-pass render for a route whose data must be in the first paint (hydrateRun handles served lazy children; per-route SSR cost was not tested).
- LiveView client navigation, head beyond title, and anything about SEO for LiveView pages beyond the SSR paint.
- Whether `useDocked.ts`, `alphatab-utils.ts` or `TableOfContents.tsx` are active (they use browser observers; I only grepped them).
- Any production app on `effect/ui`. I ran no code; this is a read-only survey.
