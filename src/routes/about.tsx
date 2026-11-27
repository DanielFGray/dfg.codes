import { AVATAR_URL, bio, EMAIL } from '#src/data/about.js'
import { personMeta } from '#src/lib/person-meta.js'
import { railLabel } from '#src/lib/site-pages.js'
import { RailSection, rail } from '#src/components/RailSection.js'
import { socials } from '#src/components/SocialIcons.js'
import type { Route } from './+types/about'

export const meta = (_args: Route.MetaArgs) =>
  personMeta({
    title: 'About - Daniel F. Gray',
    description: 'Software developer and music teacher based in Houston, Texas.',
    path: '/about',
  })

export default function About() {
  return (
    <RailSection {...railLabel('about')}>
      <div className="flex flex-col gap-10 lg:flex-row">
        {/* The frame clips the image, so the hover zoom stays inside the rounded square. */}
        <div className="w-48 shrink-0 self-start overflow-hidden rounded">
          <img
            src={`${AVATAR_URL}?s=384`}
            alt="Daniel F. Gray"
            width={192}
            height={192}
            className="w-full grayscale transition-[scale,filter] duration-250 ease-out hover:scale-115 hover:grayscale-0 motion-reduce:transition-none"
          />
        </div>
        <div className="space-y-10">
          <div className="max-w-prose space-y-4 text-lg leading-relaxed">
            {bio.map(paragraph => (
              <p key={paragraph}>{paragraph}</p>
            ))}
          </div>
          <ul className="space-y-3 text-sm">
            <li>
              <a href={`mailto:${EMAIL}`} className={`${rail.link} font-medium`}>
                {EMAIL}
              </a>
            </li>
            {socials.map(s => (
              <li key={s.label}>
                <a href={s.href} className={`group flex items-center gap-3 ${rail.link}`}>
                  <s.icon className="h-5 w-5 flex-none fill-stack-faint group-hover:fill-stack-accent" />
                  <span>{s.label}</span>
                  <span className={rail.faint}>{handle(s.href)}</span>
                </a>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </RailSection>
  )
}

/** `@name` from a profile URL such as `https://github.com/name`. */
const handle = (href: string) => `@${new URL(href).pathname.slice(1)}`
