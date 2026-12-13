import { useEffect, useRef, useState } from 'react'
import { Outlet, ScrollRestoration, useLocation } from 'react-router-dom'
import Header from './Header'
import Rail from './Rail'
import CommandPalette from './CommandPalette'
import Intro from './Intro'
import SiteState from './SiteState'
import SignedOut from './SignedOut'
import { SITES } from '../data/org'
import { useApp } from '../state/context'

/** Full-width frame around every page, in the design's original layout. */
export default function Frame() {
  const { siteId } = useApp()
  const { pathname } = useLocation()
  const [signedOut, setSignedOut] = useState(false)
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

  if (signedOut) return <SignedOut onSignIn={() => setSignedOut(false)} />
  return (
    <div className="hx-shell">
      <a className="hx-skip" href="#content">Skip to content</a>
      <div className="hx-wrap">
        <Header onSignOut={() => setSignedOut(true)} />
        <div className="hx-body">
          <Rail />
          <main ref={main} id="content" className="hx-main hx-stage" key={pathname + siteId}>
            {site.status === 'live' ? <Outlet /> : <SiteState site={site} />}
          </main>
        </div>
      </div>
      <CommandPalette />
      <Intro />
      <ScrollRestoration />
    </div>
  )
}
