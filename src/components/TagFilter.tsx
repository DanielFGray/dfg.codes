import { useId, useState, type ReactNode } from 'react'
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
 *
 * `collapsible` (Home, which offers every tag) folds the tags behind one line that opens
 * them in place; see `CollapsibleFilter`.
 */
export function TagFilter({
  allTags,
  selectedTags,
  intersectingTags,
  collapsible,
}: {
  allTags: readonly string[]
  selectedTags: readonly string[]
  intersectingTags: readonly string[]
  collapsible: boolean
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

  const group = (
    <ToggleButtonGroup
      selectionMode="multiple"
      selectedKeys={selectedTags}
      onSelectionChange={onSelectionChange}
      aria-labelledby={collapsible ? undefined : labelId}
      aria-label={collapsible ? 'filter by:' : undefined}
      className={clsx(
        'flex flex-wrap items-baseline gap-x-3 gap-y-1 font-mono text-xs',
        collapsible ? 'mt-2' : 'mb-6',
      )}
    >
      {!collapsible && (
        <span id={labelId} className="text-page-faint">
          filter by:{' '}
        </span>
      )}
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

  return collapsible ? (
    <CollapsibleFilter selectedTags={selectedTags}>{group}</CollapsibleFilter>
  ) : (
    group
  )
}

/**
 * The tags behind one line, as a native disclosure, so it opens before hydration. It
 * starts open only with a tag selected, and opens when a tag gets selected (a row's tag
 * link, while this stays mounted); the visitor can close it again. Closed, the line names
 * the selected tags. Removing the last tag leaves it open under the visitor's pointer.
 */
function CollapsibleFilter({
  selectedTags,
  children,
}: {
  selectedTags: readonly string[]
  children: ReactNode
}) {
  const picked = selectedTags.length > 0
  const [open, setOpen] = useState(picked)
  const [wasPicked, setWasPicked] = useState(picked)
  if (picked !== wasPicked) {
    setWasPicked(picked)
    if (picked) setOpen(true)
  }
  return (
    <details
      open={open}
      onToggle={event => setOpen(event.currentTarget.open)}
      className="group mb-6 font-mono text-xs"
    >
      <summary className="w-fit cursor-pointer list-none text-page-faint hover:text-page-accent [&::-webkit-details-marker]:hidden">
        <span aria-hidden className="inline-block w-3">
          <span className="group-open:hidden">+</span>
          <span className="hidden group-open:inline">−</span>
        </span>
        filter by tag
        {picked && (
          <span className="text-page-muted group-open:hidden">
            : {selectedTags.map(tag => `#${tag}`).join(' ')}
          </span>
        )}
      </summary>
      {children}
    </details>
  )
}
