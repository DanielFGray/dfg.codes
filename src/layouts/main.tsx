import { Outlet } from 'react-router'
import { SiteNav } from '#src/components/SiteNav.js'
import { QueryProvider } from '#src/lib/comments.js'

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
