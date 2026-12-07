# Search

Search is the `?q=` filter of the timeline (docs/design/timeline.md): `/?q=`,
`/blog?q=` and `/projects?q=` show the entries of that view that match, and it combines
with `?tag=`. The old `/search?q=` answers 301 to `/?q=`.

The nav's search box (`src/components/NavSearch.tsx`) writes `?q=` 250 ms after typing
pauses. On a timeline view it keeps the view and its tags; on any other page it opens
Home. The first query of a search adds a history entry and later ones replace it, so Back
leaves the search in one step.

At rest the box is a magnifier. The input opens while it is focused or holds a query:
inline on wider screens, as a bar under the nav on a phone. CSS decides this (the
`in-use` variant in `src/index.css`), and the magnifier is the input's label, so it opens
the box before the page hydrates. The box is a GET form, so Enter then searches.

## Where the index lives

Postgres holds the index: `public.posts` and `public.projects`, each with a stored
`search` vector. The server is the only writer, through owner-only functions on
`OwnerPool`:

| Rows | Written by | When |
|---|---|---|
| posts | `hidden.replace_posts` (`server/search/searchIndex.ts`) | each time the server starts, from `src/content/*.mdx` |
| projects | `hidden.replace_projects` (`server/projects/cache.ts`) | each time the project cache fetches GitHub (every 30 minutes) |

Each call replaces every row of its table in one transaction, so a deleted post or a
delisted project leaves the index. Re-running the current migration in development
recreates the tables empty; restart `bun run dev` to fill them.

A post's indexed body is its MDX after the frontmatter, plus the text of each file it
imports with `?raw`, since the page shows that text.

The visitor reads only through `public.search(query)`, which returns `(kind, key)` rows:
post slugs and project names. The timeline loader (`src/routes/timeline.tsx`) asks for
them when `?q=` changes and filters its post and project lists by them.

## The matching rule

`public.search` in the migration states it; `server/test/search.api.test.ts` holds it as
a table of cases.

- Punctuation separates words, in documents and queries alike, so `prototype` finds
  `Array.prototype.reduce`.
- Every word of the query must match. A word matches by its English stem, so `tests`
  finds `testing`.
- The last word also matches as a prefix, since it may be half typed.
- A word of four or more letters that no document contains matches its closest indexed
  words (`public.search_corrections`): trigram-similar, within two letters of its length,
  the most similar only. So `postrges` finds `postgres`.
- Stop words are dropped. A query of stop words alone matches nothing.

The corrections read `hidden.search_words`, a materialized view of every indexed word.
A materialized view ignores row-level security, so it stays out of the visitor's reach,
and `search_corrections` reads it as the owner and returns only the corrections for one
word.
