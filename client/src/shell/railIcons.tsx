import type { ReactNode } from 'react'

/** The design's own rail icons, kept exactly. */
export const RAIL: { to: string; label: string; title: string; icon: ReactNode }[] = [
  { to: '/overview', label: 'Overview', title: 'Overview', icon: (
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

