import { useEffect, useRef } from 'react'
import { Navigate, Outlet, ScrollRestoration, useLocation } from 'react-router-dom'
import Header from './Header'
import Rail from './Rail'
import CommandPalette from './CommandPalette'
import Intro from './Intro'
import SiteState from './SiteState'
import Shortcuts from './Shortcuts'
import { useAuth } from '../state/auth'
import { SITES } from '../data/org'
import { useApp } from '../state/context'

/** Full-width frame around every page, in the design's original layout. */
export default function Frame() {
  const { siteId } = useApp()
  const { user, lastSignOut } = useAuth()
  const { pathname, search, hash } = useLocation()
  const main = useRef<HTMLElement>(null)
  const site = SITES.find((s) => s.id === siteId) ?? SITES[0]

  // Stagger card entrances in reading order. Cards can arrive late (lazy pages,
  // skeletons), so number any new card as it mounts.
  useEffect(() => {
    const el = main.current
    if (!el) return
    let i = 0
    const tag = () => el.querySelectorAll<HTMLElement>('.card').forEach((c) => {
      if (!c.dataset.hx) { c.dataset.hx = '1'; c.style.setProperty('--i', String(i++)) }
    })
    tag()
    const mo = new MutationObserver(tag)
    mo.observe(el, { childList: true, subtree: true })
    return () => mo.disconnect()
  }, [pathname, siteId])

  // Signed-out visitors go to sign in, then come back to the page they asked for.
  if (!user) {
    if (lastSignOut) return <Navigate to="/signed-out" replace />
    const here = pathname + search + hash
    return <Navigate to={here === '/overview' ? '/login' : `/login?next=${encodeURIComponent(here)}`} replace />
  }
  return (
    <div className="hx-shell">
      <a className="hx-skip" href="#content">Skip to content</a>
      <div className="hx-wrap">
        <Header />
        <div className="hx-body">
          <Rail />
          <main ref={main} id="content" className="hx-main hx-stage" key={pathname + siteId}>
            {site.status === 'live' ? <Outlet /> : <SiteState site={site} />}
          </main>
        </div>
      </div>
      <CommandPalette />
      <Shortcuts />
      <Intro />
      <ScrollRestoration />
    </div>
  )
}
