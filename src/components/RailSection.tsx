// The "index rail" look shared by the site's pages: a numeral and title in a rail on the
// left (stacked above the content on a phone), content on the right.

/** Colour roles for the rail look, so a re-theme edits this block and the CSS variables. */
export const rail = {
  link: 'text-stack-strong hover:text-stack-accent',
  faint: 'font-mono text-stack-faint',
  divider: 'border-stack-line',
}

/** A page in the rail look. Its title is the page's heading. */
export function RailSection({
  id,
  numeral,
  title,
  children,
}: {
  id: string
  numeral: string
  title: string
  children: React.ReactNode
}) {
  return (
    <section
      id={id}
      aria-labelledby={`${id}-title`}
      className="grid grid-cols-1 gap-x-10 px-6 sm:px-12 md:grid-cols-[14rem_1fr]"
    >
      <div className="pt-8 md:sticky md:top-16 md:self-start md:py-12">
        <p aria-hidden="true" className="font-mono text-7xl font-light text-stack-numeral">
          {numeral}
        </p>
        <h1
          id={`${id}-title`}
          className="mt-2 text-sm font-semibold tracking-[0.2em] text-stack-strong uppercase"
        >
          {title}
        </h1>
      </div>
      <div className="min-w-0 py-8 md:py-12">{children}</div>
    </section>
  )
}
