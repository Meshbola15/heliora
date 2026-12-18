import { BarChart3, BatteryMedium, Grid3x3, LayoutGrid, Receipt, Settings2, Waypoints, type LucideIcon } from 'lucide-react'

export type NavItem = { to: string; label: string; icon: LucideIcon; group: 'Monitor' | 'Account'; hint: string; key: string }

export const NAV: NavItem[] = [
  { to: '/overview', label: 'Overview', icon: LayoutGrid, group: 'Monitor', hint: 'Today at a glance', key: 'G O' },
  { to: '/production', label: 'Production', icon: BarChart3, group: 'Monitor', hint: 'Yield, performance ratio, losses', key: 'G P' },
  { to: '/storage', label: 'Storage', icon: BatteryMedium, group: 'Monitor', hint: 'Battery charge, health, reserve', key: 'G B' },
  { to: '/strings', label: 'Strings', icon: Waypoints, group: 'Monitor', hint: '12 strings across 4 roofs', key: 'G S' },
  { to: '/panels', label: 'Panels', icon: Grid3x3, group: 'Monitor', hint: 'Module-level map of 300 panels', key: 'G M' },
  { to: '/billing', label: 'Billing', icon: Receipt, group: 'Account', hint: 'Savings, statements, payback', key: 'G $' },
  { to: '/settings', label: 'Settings', icon: Settings2, group: 'Account', hint: 'Site, tariff, alerts, team', key: 'G ,' },
]
