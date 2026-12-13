import { lazy, Suspense, useEffect, type ReactNode } from 'react'
import { createBrowserRouter, Navigate, RouterProvider, useLocation } from 'react-router-dom'
import AppProvider from './state/AppProvider'
import Frame from './shell/Frame'
import { NAV } from './shell/nav'
import { CardSkeleton } from './ui/Layout'

// Each page loads on demand; the frame stays put while it arrives.
const Overview = lazy(() => import('./pages/Overview'))
const Production = lazy(() => import('./pages/Production'))
const Storage = lazy(() => import('./pages/Storage'))
const Strings = lazy(() => import('./pages/Strings'))
const Panels = lazy(() => import('./pages/Panels'))
const Billing = lazy(() => import('./pages/Billing'))
const Settings = lazy(() => import('./pages/Settings'))

function Page({ children }: { children: ReactNode }) {
  return <Suspense fallback={<section className="card"><CardSkeleton rows={5} /></section>}>{children}</Suspense>
}

function Titled({ children }: { children: ReactNode }) {
  const { pathname, hash } = useLocation()
  useEffect(() => {
    const page = NAV.find((n) => (n.to === '/' ? pathname === '/' : pathname.startsWith(n.to)))
    document.title = `${page?.label ?? 'Heliora'} · Westgate Depot · Heliora`
  }, [pathname])
  useEffect(() => {
    if (!hash) return
    const t = window.setTimeout(() => document.getElementById(hash.slice(1))?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 120)
    return () => window.clearTimeout(t)
  }, [hash, pathname])
  return <>{children}</>
}

const router = createBrowserRouter([
  {
    element: <AppProvider><Titled><Frame /></Titled></AppProvider>,
    children: [
      { path: '/', element: <Page><Overview /></Page> },
      { path: '/production', element: <Page><Production /></Page> },
      { path: '/storage', element: <Page><Storage /></Page> },
      { path: '/strings', element: <Page><Strings /></Page> },
      { path: '/panels', element: <Page><Panels /></Page> },
      { path: '/billing', element: <Page><Billing /></Page> },
      { path: '/settings', element: <Page><Settings /></Page> },
      { path: '*', element: <Navigate to="/" replace /> },
    ],
  },
])

export default function App() {
  return <RouterProvider router={router} />
}
