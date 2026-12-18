import { lazy, Suspense, useEffect, type ReactNode } from 'react'
import { createBrowserRouter, Navigate, Outlet, RouterProvider, useLocation } from 'react-router-dom'
import AppProvider from './state/AppProvider'
import AuthProvider from './state/AuthProvider'
import Frame from './shell/Frame'
import { NAV } from './shell/nav'
import { CardSkeleton } from './ui/Layout'
import { finishPreload } from './shell/preload'

// Each page loads on demand; the frame stays put while it arrives.
const Overview = lazy(() => import('./pages/Overview'))
const Production = lazy(() => import('./pages/Production'))
const Storage = lazy(() => import('./pages/Storage'))
const Strings = lazy(() => import('./pages/Strings'))
const Panels = lazy(() => import('./pages/Panels'))
const Billing = lazy(() => import('./pages/Billing'))
const Settings = lazy(() => import('./pages/Settings'))
const Login = lazy(() => import('./auth/Login'))
const Verify = lazy(() => import('./auth/Verify'))
const Forgot = lazy(() => import('./auth/Forgot'))
const SignedOut = lazy(() => import('./auth/SignedOut'))

/** Sits beside a lazy page, so its effect runs only once that page has arrived. */
function PageReady() {
  useEffect(finishPreload, [])
  return null
}

function Page({ children }: { children: ReactNode }) {
  return <Suspense fallback={<section className="card"><CardSkeleton rows={5} /></section>}>{children}<PageReady /></Suspense>
}

const AUTH_TITLES: Record<string, string> = {
  '/login': 'Sign in · Heliora', '/login/verify': 'Verify it’s you · Heliora', '/forgot-password': 'Reset password · Heliora', '/signed-out': 'Signed out · Heliora',
}

function AuthPage({ children }: { children: ReactNode }) {
  return <Suspense fallback={<div style={{ minHeight: '100vh', background: 'var(--bg)' }} />}>{children}<PageReady /></Suspense>
}

function Titled({ children }: { children: ReactNode }) {
  const { pathname, hash } = useLocation()
  useEffect(() => {
    if (AUTH_TITLES[pathname]) { document.title = AUTH_TITLES[pathname]; return }
    const page = NAV.find((n) => pathname.startsWith(n.to))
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
    element: <AuthProvider><AppProvider><Titled><Outlet /></Titled></AppProvider></AuthProvider>,
    children: [
      // The site opens on sign-in; the dashboard starts at /overview.
      { path: '/', element: <Navigate to="/login" replace /> },
      { path: '/login', element: <AuthPage><Login /></AuthPage> },
      { path: '/login/verify', element: <AuthPage><Verify /></AuthPage> },
      { path: '/forgot-password', element: <AuthPage><Forgot /></AuthPage> },
      { path: '/signed-out', element: <AuthPage><SignedOut /></AuthPage> },
      { path: '/logout', element: <Navigate to="/signed-out" replace /> },
      {
        element: <Frame />,
        children: [
      { path: '/overview', element: <Page><Overview /></Page> },
      { path: '/production', element: <Page><Production /></Page> },
      { path: '/storage', element: <Page><Storage /></Page> },
      { path: '/strings', element: <Page><Strings /></Page> },
      { path: '/panels', element: <Page><Panels /></Page> },
      { path: '/billing', element: <Page><Billing /></Page> },
      { path: '/settings', element: <Page><Settings /></Page> },
          { path: '*', element: <Navigate to="/overview" replace /> },
        ],
      },
    ],
  },
])

export default function App() {
  return <RouterProvider router={router} />
}
