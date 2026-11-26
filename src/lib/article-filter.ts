// Pure rules for the blog's tag filter. Kept apart from `articles.ts`, which imports a
// Vite virtual module and so cannot load in a unit test.

type Tagged = { tags?: readonly string[] }

/** The tags the URL selects: every non-empty `?tag=` value. */
export function selectedTagsFrom(params: URLSearchParams): string[] {
  return params.getAll('tag').filter(Boolean)
}

/**
 * The articles that carry every selected tag (AND), and the tags that still intersect.
 *
 * With a filter active, a tag that no filtered article carries cannot narrow the
 * result, so the tag filter disables it until another filter makes it intersect again.
 * `intersectingTags` is empty when nothing is selected.
 */
export function filterByTags<T extends Tagged>(
  articles: readonly T[],
  selectedTags: readonly string[],
): { articles: T[]; intersectingTags: string[] } {
  if (selectedTags.length === 0) return { articles: [...articles], intersectingTags: [] }
  const filtered = articles.filter(a => selectedTags.every(tag => a.tags?.includes(tag)))
  return {
    articles: filtered,
    intersectingTags: [...new Set(filtered.flatMap(a => a.tags ?? []))],
  }
}
