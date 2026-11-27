// The pure rule for the article's scroll-spy. `useScrollSpy` measures the headings and
// feeds the numbers in; nothing here touches the DOM.

/** A heading's id and the viewport y of its top edge. */
export type HeadingTop = { id: string; top: number }

/**
 * The id of the heading the reader is in: the last heading whose top has scrolled up to
 * `line` (a viewport y), or undefined above the first heading.
 *
 * At the bottom of the page the last heading wins: a short last section can never scroll
 * its heading up to the line, so it would otherwise never highlight.
 */
export function activeHeading(
  headings: readonly HeadingTop[],
  line: number,
  atBottom: boolean,
): string | undefined {
  if (atBottom) return headings.at(-1)?.id
  return headings.findLast(heading => heading.top <= line)?.id
}
