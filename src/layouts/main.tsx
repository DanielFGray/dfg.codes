import { Outlet } from 'react-router'
import { SiteNav } from '#src/components/SiteNav.js'
import { QueryProvider } from '#src/lib/comments.js'

/** Every page: the fixed site nav over the page's own content. pt-16 clears the nav. */
export default function MainLayout() {
  return (
    <QueryProvider>
      <div className="relative min-h-full w-full self-start bg-stack-bg pt-16 text-stack-text">
        <SiteNav />
        <main>
          <Outlet />
        </main>
      </div>
    </QueryProvider>
  )
}
