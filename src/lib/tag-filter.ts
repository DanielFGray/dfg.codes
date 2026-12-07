// Pure rules for the timeline's tag filter. Posts and projects share one set of tags: a
// tag matches any row that carries it, whatever its kind.

/** The tags the URL selects: every non-empty `?tag=` value. */
export function selectedTagsFrom(params: URLSearchParams): string[] {
  return params.getAll('tag').filter(Boolean)
}

/** Every tag that `items` carry, once each, in alphabetical order. */
export function tagsOf<T>(items: readonly T[], tags: (item: T) => readonly string[]): string[] {
  return [...new Set(items.flatMap(tags))].toSorted()
}

/**
 * The items that carry every selected tag (AND), and the tags that still intersect.
 *
 * With a filter active, a tag that no filtered item carries cannot narrow the result, so
 * the tag filter disables it until another filter makes it intersect again.
 * `intersectingTags` is empty when nothing is selected.
 */
export function filterByTags<T>(
  items: readonly T[],
  selectedTags: readonly string[],
  tags: (item: T) => readonly string[],
): { items: T[]; intersectingTags: string[] } {
  if (selectedTags.length === 0) return { items: [...items], intersectingTags: [] }
  const filtered = items.filter(item => selectedTags.every(tag => tags(item).includes(tag)))
  return { items: filtered, intersectingTags: tagsOf(filtered, tags) }
}
