import type { ReactNode } from 'react'
import { Link, NavLink } from 'react-router-dom'

const NAV: { to: string; label: string; title: string; icon: ReactNode }[] = [
  { to: '/', label: 'Overview', title: 'Overview', icon: (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><circle cx="7.5" cy="7.5" r="3.2" /><circle cx="16.5" cy="7.5" r="3.2" /><circle cx="7.5" cy="16.5" r="3.2" /><circle cx="16.5" cy="16.5" r="3.2" /></svg>
  ) },
  { to: '/production', label: 'Production', title: 'Production', icon: (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3.5" y="3.5" width="17" height="17" rx="4" /><path d="M8 16.5v-3M12 16.5v-8M16 16.5v-5" /></svg>
  ) },
  { to: '/storage', label: 'Storage', title: 'Storage', icon: (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="7" width="16" height="10" rx="2.5" /><path d="M21 10.5v3M6.5 10.5v3M9.5 10.5v3" /></svg>
  ) },
  { to: '/strings', label: 'Strings and panels', title: 'Strings', icon: (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 5h14l-2 10H4z" /><path d="M5 10h14M11.5 5l-1.5 10M12 15v4.5M8.5 19.5h7" /></svg>
  ) },
  { to: '/panels', label: 'Panels', title: 'Panels', icon: (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" aria-hidden="true">
      {[3.5, 9.7, 15.9].flatMap((y) => [3.5, 9.7, 15.9].map((x) => <rect key={`${x}-${y}`} x={x} y={y} width="4.6" height="4.6" rx="1.2" />))}
    </svg>
  ) },
  { to: '/billing', label: 'Billing', title: 'Billing', icon: (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 3.5h12v17l-2.5-1.6-2 1.6-1.5-1.2-1.5 1.2-2-1.6L6 20.5z" /><path d="M9 8.5h6M9 12h6M9 15.5h3.5" /></svg>
  ) },
  { to: '/settings', label: 'Settings', title: 'Settings', icon: (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3" /><path d="M12 2.8l1.6 2.3 2.8-.4.9 2.6 2.6.9-.4 2.8 2.3 1.6-2.3 1.6.4 2.8-2.6.9-.9 2.6-2.8-.4L12 21.2l-1.6-2.3-2.8.4-.9-2.6-2.6-.9.4-2.8L2.8 12l2.3-1.6-.4-2.8 2.6-.9.9-2.6 2.8.4z" /></svg>
  ) },
]

type ShellProps = {
  children: ReactNode
  /** Number of open alerts shown on the bell. */
  alertCount?: number
  /** Where the bell links to. A value starting with '#' scrolls within the page. */
  alertHref?: string
}

/** Page chrome shared by every Heliora screen: header, bell, avatar and the left nav rail. */
export default function Shell({ children, alertCount = 2, alertHref = '/strings' }: ShellProps) {
  const bell = (
    <>
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15z" /><path d="M10 20.5a2 2 0 0 0 4 0" /></svg>
      {alertCount > 0 && <span className="badge" />}
    </>
  )
  return (
    <div style={{ minHeight: '100vh', background: '#F4F7F5', color: '#0A0A0A' }}>
      <div style={{ maxWidth: 1440, margin: '0 auto', padding: '28px 32px 56px' }}>
        <header style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '16px 24px' }}>
          <Link to="/" aria-label="Heliora home" style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <span style={{ width: 46, height: 46, borderRadius: '50%', background: '#1FE88A', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flex: 'none' }}>
              <svg width="26" height="26" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M5 16.5a7 7 0 0 1 14 0z" fill="#0A0A0A" /><path d="M3 19.5h18M12 4.5v2.6M5.3 7.6l1.8 1.8M18.7 7.6l-1.8 1.8" stroke="#0A0A0A" strokeWidth="2" strokeLinecap="round" /></svg>
            </span>
            <span style={{ fontSize: 27, fontWeight: 400, letterSpacing: '-0.03em' }}>Heliora</span>
          </Link>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            {alertHref.startsWith('#')
              ? <a className="circ" href={alertHref} aria-label={`Alerts, ${alertCount} open`}>{bell}</a>
              : <Link className="circ" to={alertHref} aria-label={`Alerts, ${alertCount} open`}>{bell}</Link>}
            <span aria-label="Signed in as Amara Okafor" style={{ width: 46, height: 46, borderRadius: '50%', background: '#0A0A0A', color: '#FFFFFF', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: 15, fontWeight: 500, letterSpacing: '0.02em' }}>AO</span>
          </div>
        </header>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '24px 28px', marginTop: 36, alignItems: 'flex-start' }}>
          <nav className="rail" aria-label="Main" style={{ marginTop: 112 }}>
            {NAV.map((n) => (
              <NavLink key={n.to} to={n.to} end aria-label={n.label} title={n.title} className={({ isActive }) => (isActive ? 'rl on' : 'rl')}>
                {n.icon}
              </NavLink>
            ))}
          </nav>
          <main style={{ flex: '999 1 560px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 16 }}>
            {children}
          </main>
        </div>
      </div>
    </div>
  )
}
