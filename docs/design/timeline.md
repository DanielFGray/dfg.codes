# Timeline

Home (`/`), Blog (`/blog`) and Projects (`/projects`) are three views of one
timeline: every post at its article date and every project at its GitHub
creation date, grouped by year, newest first.

## Views

`src/lib/site-pages.ts` names what each address shows (`shows`: all, posts,
projects). `timelineView(pathname)` reads it, and the router, the nav and the
page motion all ask it whether a page is a timeline view.

`src/routes/timeline.tsx` is a layout route over the three addresses. It
loads the posts, the project list and the post activity once, and draws the
header, the count line, the tag filter and the rows. The child routes hold
only each address's meta, and an empty component, since React Router treats a
leaf route without one as a resource route.

The projects are every public repository on GitHub that is neither a fork nor
archived (`GitHubForge` in `server/projects/github.ts`), read through the
server's project cache, which a webhook refreshes (docs/design/projects.md). The
site keeps no list of its own: to take a project off the site, archive its
repository. A repository's homepage is its live link.

## Home folds projects

Home reads posts first. Within a year, each run of projects with no post
between them is one row: the run's days, its count, and its first four names
(`foldProjectRuns` and `runNames` in `src/components/timeline/entries.ts`).
The row is a native disclosure, so it opens in place before hydration, and it
starts closed on every visit. A run keys on the post above it, so a project the
server pushes into a run keeps an open run open. As a run opens, its projects fade
and drop into place (`page-motion.css`).

Home folds only with no search and no tag filter: those show the rows the
visitor asked for. Projects lists every project, and the count line and the
year counts count every project either way.

## Filters

`?q=` (search, docs/design/search.md) and `?tag=` work on every view, and
they combine. A search keeps only what it matched. A post must carry every
selected tag.

Posts and projects share one set of tags. A post's tags come from its
frontmatter; a project's are its GitHub topics, and nothing else supplies
them. A tag matches a row of either kind by its exact name, so
`?tag=postgresql` lists the posts and the projects that carry `postgresql`.
Tags use a technology's full name, as GitHub topics do (`postgresql`,
`effect-ts`); a post tag spelled otherwise misses the projects.

Every view draws the tag filter, offering the tags of the kinds it lists:
Blog the post tags, Projects the project tags, Home both. A tag link in a row
filters the view on screen. `shownEntries`
(`src/components/timeline/entries.ts`) holds the rules, and
`src/lib/tag-filter.ts` the tag matching.

A view offers dozens of tags, so the filter folds behind one line, `filter by
tag`, a native disclosure that opens the tags in place (`TagFold` in
`TagFilter.tsx`). It starts open only when the address selects a tag, and it
opens when a tag gets selected, as from a row's tag link. The visitor can
close it again, and closed it names the selected tags. Removing the last tag
leaves it open. The filter stays mounted across the three views, so it stays
open or closed as the visitor moves among them.

The count line counts what the view shows, so it changes with the view and the
filters, and names the query.

## Motion

A change of view runs the views moment, and a change of filter the rows
moment (`page-motion.ts`). In both, each row and each year block is matched by
element identity, so one that both sides show slides to its new place, and the
others fade in or out. Identity holds because the layout stays mounted across
the three addresses and the rows keep their keys. The views moment moves the
tag pills the same way, since each view offers its own tags. The rows moment
leaves the pills out of the transition, so they take the next press while the
rows move. The layout's `shouldRevalidate` skips the loader for
these moves, so the transition starts without a server round trip. A new
query is the exception: it needs the search API, so the loader runs first.

A nav move between a timeline view and any other page (About) runs a slide
instead. The pages sit in a row in nav order, and the new page pushes the old one
out from its side over 350 ms: About, last in the nav, comes in from the right, and
the page after it comes in from the left. Back runs the same slide as a link to the
same page.
