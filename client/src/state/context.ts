import { createContext, useContext } from 'react'

export type NoticeKind = 'alert' | 'billing' | 'system' | 'team'
export type Notice = {
  id: string
  kind: NoticeKind
  title: string
  body: string
  time: string
  /** Route to open when the notice is clicked. */
  to: string
  read: boolean
  /** Unresolved alerts count towards the bell badge. */
  open: boolean
}

/** One line in the site activity log (equipment and weather events). */
export type LogEntry = { id: string; title: string; body: string; time: string; to: string; source: string }

export type ToastTone = 'info' | 'success' | 'error'
export type Toast = { id: number; title: string; sub?: string; tone: ToastTone; action?: { label: string; run: () => void } }
export type ToastInput = Omit<Toast, 'id' | 'tone'> & { tone?: ToastTone }

export type AppState = {
  siteId: string
  setSiteId: (id: string) => void
  /** Strings with a cleaning visit booked, keyed by string id (e.g. S-07). */
  booked: Record<string, true>
  book: (ids: string[]) => void
  unbook: (ids: string[]) => void
  /** Repair ticket for the S-03 panel 7 hot spot has been raised with the contractor. */
  hotTicket: boolean
  setHotTicket: (v: boolean) => void
  /** Battery reserve floor in percent, shared by Storage and Settings. */
  floor: number
  setFloor: (v: number) => void
  notices: Notice[]
  markRead: (id: string) => void
  markAllRead: () => void
  openAlerts: number
  /** Site activity log, newest first. */
  activity: LogEntry[]
  toast: (t: ToastInput) => void
  paletteOpen: boolean
  setPaletteOpen: (v: boolean) => void
}

export const AppContext = createContext<AppState | null>(null)

export function useApp(): AppState {
  const v = useContext(AppContext)
  if (!v) throw new Error('useApp must be used inside <AppProvider>')
  return v
}

/** Strings that currently show soiling losses at Westgate Depot. */
export const SOILED = ['S-07', 'S-08'] as const
export const CLEANING_DAY = 'Mon 14 Dec'

/** Contractor ticket reference for the S-03 panel 7 hot spot. */
export const HOT_TICKET = 'CSS-48213'
