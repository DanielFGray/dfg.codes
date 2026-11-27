import { uses } from '#src/data/uses.js'
import { personMeta } from '#src/lib/person-meta.js'
import { railLabel } from '#src/lib/site-pages.js'
import { RailSection, rail } from '#src/components/RailSection.js'
import type { Route } from './+types/uses'

export const meta = (_args: Route.MetaArgs) =>
  personMeta({
    title: 'Uses - Daniel F. Gray',
    description: 'The software, hardware and music gear Daniel F. Gray uses.',
    path: '/uses',
  })

export default function Uses() {
  return (
    <RailSection {...railLabel('uses')}>
      <div className="space-y-12">
        {uses.map(group => (
          <div key={group.title}>
            <h2 className={`mb-4 text-xs ${rail.faint}`}>{group.title}</h2>
            <dl className="space-y-4">
              {group.items.map(item => (
                <div key={item.title} className="grid gap-1 sm:grid-cols-[16rem_1fr] sm:gap-6">
                  <dt className="text-stack-strong">
                    {item.href ? (
                      <a href={item.href} className={`${rail.link} underline`}>
                        {item.title}
                      </a>
                    ) : (
                      item.title
                    )}
                  </dt>
                  <dd className="text-sm text-stack-muted">{item.body}</dd>
                </div>
              ))}
            </dl>
          </div>
        ))}
      </div>
    </RailSection>
  )
}
