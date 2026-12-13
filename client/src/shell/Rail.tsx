import { useLayoutEffect, useRef } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import { RAIL } from './railIcons'
import { SOILED, useApp } from '../state/context'
import Tip from '../ui/Tip'

/** The design's round icon rail, with an indicator that glides to the active page. */
export default function Rail() {
  const { pathname } = useLocation()
  const { booked, hotTicket } = useApp()
  const nav = useRef<HTMLElement>(null)
  const ind = useRef<HTMLSpanElement>(null)
  const dots: Record<string, boolean> = { '/strings': SOILED.some((s) => !booked[s]), '/panels': !hotTicket }

  useLayoutEffect(() => {
    const place = () => {
      const on = nav.current?.querySelector<HTMLElement>('.rl.on'), i = ind.current
      if (!i) return
      if (!on) { i.style.opacity = '0'; return }
      i.style.opacity = '1'
      i.style.width = `${on.offsetWidth}px`
      i.style.height = `${on.offsetHeight}px`
      i.style.transform = `translate(${on.offsetLeft}px, ${on.offsetTop}px)`
    }
    place()
    window.addEventListener('resize', place)
    return () => window.removeEventListener('resize', place)
  }, [pathname])

  return (
    <nav ref={nav} className="rail hx-rail" aria-label="Main">
      <span ref={ind} className="hx-rail-ind" aria-hidden="true" />
      {RAIL.map((n) => (
        <Tip key={n.to} content={n.title} side="right" delay={150}>
          <NavLink to={n.to} end={n.to === '/'} viewTransition aria-label={n.label} className={({ isActive }) => (isActive ? 'rl on' : 'rl')}>
            {n.icon}
            {dots[n.to] && <span className="hx-rail-dot" aria-hidden="true" />}
          </NavLink>
        </Tip>
      ))}
    </nav>
  )
}
