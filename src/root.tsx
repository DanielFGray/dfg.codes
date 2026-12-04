import { isRouteErrorResponse, Links, Meta, Outlet, Scripts, ScrollRestoration } from 'react-router'
import { ErrorPage } from '#~/components/ErrorPage.js'
import type { LinksFunction } from 'react-router'
import { useLayoutEffect } from 'react'
import { noFlashScript, syncDarkMode } from '#~/lib/theme.js'
import { PageViews } from '#~/components/PageViews.js'
import { useRouteMoment } from '#~/components/page-motion.js'
import stylesheet from './index.css?url'

export const links: LinksFunction = () => [
  { rel: 'icon', href: '/favicon.svg', type: 'image/svg+xml' },
  { rel: 'stylesheet', href: stylesheet },
]

function DarkModeSync() {
  useLayoutEffect(syncDarkMode, [])
  return null
}

export function Layout({ children }: { children: React.ReactNode }) {
  useRouteMoment()
  return (
    <html lang="en" className="h-full" suppressHydrationWarning>
      <head>
        <meta charSet="UTF-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <script dangerouslySetInnerHTML={{ __html: noFlashScript }} />
        <Meta />
        <Links />
      </head>
      <body className="flex h-full bg-primary-100 antialiased dark:bg-primary-900">
        <DarkModeSync />
        {children}
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  )
}

export default function Root() {
  return (
    <>
      <PageViews />
      <Outlet />
    </>
  )
}

/** Any uncaught route error, and an unknown URL (a 404 response), in the rail look. */
export function ErrorBoundary({ error }: { error: unknown }) {
  if (isRouteErrorResponse(error) && error.status === 404) {
    return <ErrorPage status={404} title="Not found" message="Nothing lives at this address." />
  }
  // The message and stack reach the page only in development.
  const detail =
    import.meta.env.DEV && error instanceof Error ? (error.stack ?? error.message) : undefined
  return (
    <ErrorPage
      status={isRouteErrorResponse(error) ? error.status : 500}
      title="Error"
      message="Something went wrong on this page."
      detail={detail}
    />
  )
}
