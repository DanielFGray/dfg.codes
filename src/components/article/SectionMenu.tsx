import { Button, Menu, MenuItem, MenuTrigger, Popover } from 'react-aria-components'
import { clsx } from 'clsx'
import type { TocEntry } from '#~/lib/articles.js'
import { jumpToHeading } from './TableOfContents.js'

/**
 * The contents on a phone: a pill in the bottom-left corner that names the section in
 * view and opens a menu of every section. The rail holds the same list from `md` up.
 */
export function SectionMenu({
  headings,
  activeId,
  className,
}: {
  headings: readonly TocEntry[]
  activeId: string | undefined
  className?: string
}) {
  if (headings.length === 0) return null
  const current = headings.find(h => h.id === activeId)
  return (
    <div className={className}>
      <MenuTrigger>
        <Button
          aria-label="Jump to section"
          className={({ isFocusVisible }) =>
            clsx(
              'flex max-w-full items-center gap-2 rounded-full bg-page-bg px-3 py-2 text-sm text-page-strong shadow-md outline-none',
              isFocusVisible && 'ring-2 ring-page-accent',
            )
          }
        >
          <ListIcon />
          <span className="truncate">{current?.text ?? 'Contents'}</span>
          <span aria-hidden="true" className="text-page-faint">
            ▾
          </span>
        </Button>
        <Popover
          placement="top start"
          offset={8}
          className="max-h-[60dvh] w-[min(20rem,calc(100vw-2rem))] overflow-y-auto rounded-xl border border-page-line bg-page-bg p-1 shadow-xl"
        >
          <Menu
            aria-label="Sections"
            onAction={id => jumpToHeading(String(id))}
            className="outline-none"
          >
            {headings.map(heading => (
              <MenuItem
                key={heading.id}
                id={heading.id}
                textValue={heading.text}
                className={({ isFocused }) =>
                  clsx(
                    'cursor-pointer rounded-lg py-2 pr-3 leading-snug outline-none',
                    heading.level === 3 ? 'pl-7 text-xs' : 'pl-3 text-sm',
                    heading.id === activeId ? 'text-page-accent' : 'text-page-muted',
                    isFocused && 'bg-page-line/60 text-page-strong',
                  )
                }
              >
                {heading.text}
              </MenuItem>
            ))}
          </Menu>
        </Popover>
      </MenuTrigger>
    </div>
  )
}

function ListIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      aria-hidden="true"
      className="size-4 shrink-0"
    >
      <path d="M4 6h16M4 12h16M4 18h10" />
    </svg>
  )
}
