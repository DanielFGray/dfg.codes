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

A project with no creation date (no public repository) has no row, so the
site does not show it.

## Filters

`?q=` (search, docs/design/search.md) and `?tag=` work on every view, and
they combine. A search keeps only what it matched. A post must carry every
selected tag.
Projects carry no tags, so any selected tag hides them. The tag filter is drawn
on the views that list posts. A tag link in a row filters the view on screen.
`shownEntries` (`src/components/timeline/entries.ts`) holds the rule.

The count line counts what the view shows, so it changes with the view and the
filters, and names the query.

## Motion

A change of view or of filter runs the rows moment (`page-motion.ts`): each
row and each year block is matched by element identity, so one that both
views show slides to its new place, and the others fade in or out. Identity
holds because the layout stays mounted across the three addresses and the
rows keep their keys. The layout's `shouldRevalidate` skips the loader for
these moves, so the transition starts without a server round trip. A new
query is the exception: it needs the search API, so the loader runs first.

A nav move between a timeline view and any other page (About) runs a slide
instead. The pages sit in a row in nav order, and the new page pushes the old one
out from its side over 350 ms: About, last in the nav, comes in from the right, and
the page after it comes in from the left. Back runs the same slide as a link to the
same page.
