import type { ReactNode } from 'react'
import { Form } from 'react-router'

/**
 * A search box that opens /search?q=. It is a plain GET form, so it works before the page
 * hydrates. `query` fills it on the search page; the box remounts when the query changes, so
 * Back shows the query of the page it returns to.
 */
export function SearchForm({
  query = '',
  label,
  placeholder = 'posts and projects',
  autoFocus,
  className,
}: {
  query?: string
  /** Shown before the box. The box has its own accessible name either way. */
  label?: ReactNode
  placeholder?: string
  autoFocus?: boolean
  className?: string
}) {
  return (
    <Form method="get" action="/search" role="search" className={className}>
      <label className="flex items-center gap-2">
        {label && <span aria-hidden="true">{label}</span>}
        <input
          key={query}
          type="search"
          name="q"
          aria-label="Search posts and projects"
          defaultValue={query}
          maxLength={200}
          // oxlint-disable-next-line jsx-a11y/no-autofocus -- the search page exists to take this input
          autoFocus={autoFocus}
          placeholder={placeholder}
          // @tailwindcss/forms gives a search input a border, padding and its own type size;
          // this box takes the look of the text around it.
          className="min-w-0 flex-1 border-0 bg-transparent p-0 text-[length:inherit] leading-[inherit] text-page-strong placeholder:text-page-faint focus:ring-0 focus:outline-none"
        />
      </label>
    </Form>
  )
}

/** A magnifying glass, drawn in the current colour. */
export function SearchIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={className}>
      <circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" strokeWidth="2" />
      <path
        d="m20 20-4-4"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  )
}
