import { useId } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { ToggleButton, ToggleButtonGroup, type Key } from 'react-aria-components'
import { clsx } from 'clsx'
import { useRouteMotion } from './page-motion.js'

/**
 * The timeline's tag filter, offering the tags of what the view lists. Each tag toggles its membership in the `?tag=` search
 * params of the view on screen, so a filter is a shareable URL and the back button walks
 * filter states. The URL is the only source of the selection.
 *
 * Filter changes push a location so Back restores the previous selection.
 *
 * A tag acts on release, like every link and button on the site. The filter change runs
 * a view transition, and while one runs the browser sends the pressed element a
 * pointerleave and then a pointerenter. React Aria starts a press again on that enter, so
 * a control that acts on press start (a TagGroup tag) toggles twice and undoes the change.
 */
export function TagFilter({
  allTags,
  selectedTags,
  intersectingTags,
}: {
  allTags: readonly string[]
  selectedTags: readonly string[]
  intersectingTags: readonly string[]
}) {
  const navigate = useNavigate()
  const location = useLocation()
  const labelId = useId()
  const motion = useRouteMotion()

  const onSelectionChange = (selection: Set<Key>) => {
    // The other filters (?q=) stay as they are.
    const params = new URLSearchParams(location.search)
    params.delete('tag')
    for (const key of selection) params.append('tag', String(key))
    const search = params.size ? `?${params}` : ''
    void navigate(`${location.pathname}${search}`, {
      preventScrollReset: true,
      viewTransition: motion,
    })
  }

  // An empty intersection (the selected tags match no article) disables nothing: the
  // selection that emptied the list must stay undoable, and a selected tag is never
  // disabled.
  const isDimmed = (tag: string) =>
    selectedTags.length > 0 && intersectingTags.length > 0 && !intersectingTags.includes(tag)

  return (
    <ToggleButtonGroup
      selectionMode="multiple"
      selectedKeys={selectedTags}
      onSelectionChange={onSelectionChange}
      aria-labelledby={labelId}
      className="mb-6 flex flex-wrap items-baseline gap-x-3 gap-y-1 font-mono text-xs"
    >
      <span id={labelId} className="text-page-faint">
        filter by:{' '}
      </span>
      {allTags.map(tag => (
        <ToggleButton
          key={tag}
          id={tag}
          isDisabled={isDimmed(tag)}
          className={({ isSelected, isDisabled, isFocusVisible }) =>
            clsx(
              // A pill both views offer slides on a change of view (page-motion.css).
              'page-motion-pill rounded px-1 pb-0.5 outline outline-1 outline-transparent transition-opacity duration-200',
              isDisabled && 'opacity-20',
              !isDisabled && 'cursor-pointer',
              !isDisabled && !isSelected && 'hover:text-page-accent',
              !isDisabled && isFocusVisible && 'outline-2 outline-offset-2 outline-page-accent',
              isSelected ? 'bg-page-accent text-page-bg' : 'text-page-muted',
            )
          }
        >
          #{tag}
        </ToggleButton>
      ))}
    </ToggleButtonGroup>
  )
}
