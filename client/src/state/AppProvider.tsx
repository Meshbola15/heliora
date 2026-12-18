import { useCallback, useMemo, useRef, useState, type ReactNode } from 'react'
import { AlertTriangle, Check, Info, X } from 'lucide-react'
import { AppContext, CLEANING_DAY, HOT_TICKET, SOILED, type AppState, type LogEntry, type Notice, type Toast, type ToastInput } from './context'
import LiveProvider from './LiveProvider'
import { clock, type LiveEvent } from '../data/telemetry'
import { CONTRACTOR } from '../data/org'

const BASE_NOTICES: Omit<Notice, 'read' | 'open'>[] = [
  { id: 'n-soil', kind: 'alert', title: 'Soiling on S-07 and S-08', body: 'Both Annex roof strings are 22–26% below expected. Last cleaned 94 days ago.', time: '13:12', to: '/strings?s=S-07' },
  { id: 'n-hot', kind: 'alert', title: 'Hot spot on S-03, panel 7', body: 'Running 17 °C hotter than its neighbours with voltage down a sixth. Likely a failed cell or bypass diode.', time: '11:48', to: '/panels' },
  { id: 'n-cloud', kind: 'system', title: 'Cloud dip 10:05–11:50', body: 'All 12 strings dropped together, so it was weather, not equipment. 28 kWh below forecast.', time: '11:52', to: '/production' },
  { id: 'n-inv', kind: 'billing', title: 'November statement settled', body: 'Net grid bill of $1,834 paid on 5 Dec. Solar saved $3,395 in November.', time: 'Yesterday', to: '/billing' },
  { id: 'n-fw', kind: 'system', title: 'INV-C firmware 2.8.4 installed', body: 'Applied overnight with no downtime. Release notes are in Settings → Devices.', time: 'Thu', to: '/settings' },
  { id: 'n-team', kind: 'team', title: 'Tomás Keane joined Westgate Depot', body: 'Invited by Daniel Reyes with Editor access.', time: 'Wed', to: '/settings' },
]

/** Earlier today, as the gateway logged it. */
const SEED_LOG: LogEntry[] = [
  { id: 'l-1', time: '13:36', source: 'Cold store', title: 'Compressor rack 1 started', body: 'Freezer room 1 rose to −20.8 °C after dock door 2 opened. Site load up 6.8 kW.', to: '/overview' },
  { id: 'l-2', time: '13:31', source: 'INV-C', title: 'S-07 and S-08 still below expected', body: 'Both Annex roof strings 20–24% under their neighbours in the same light. Soiling alert stays open.', to: '/strings?s=S-07' },
  { id: 'l-3', time: '13:24', source: 'Weather', title: 'Passing cloud cleared', body: 'Output dipped 27% for 1.8 min across all 12 strings, then recovered. Weather, not equipment.', to: '/production' },
  { id: 'l-4', time: '13:02', source: 'Battery', title: 'Charging at the 30 kW limit', body: 'Solar surplus above 30 kW now exports to the grid at $0.07/kWh.', to: '/storage' },
  { id: 'l-5', time: '12:47', source: 'Cold store', title: 'Compressor rack 3 cycled off', body: 'Chill room back at set point (+2.0 °C). Site load down 5.9 kW.', to: '/overview' },
  { id: 'l-6', time: '12:15', source: 'Meter 0441-7762', title: 'Half-hourly reads sent to utility', body: '48 intervals for 11 Dec accepted by Coastline Power. No gaps.', to: '/billing' },
  { id: 'l-7', time: '11:52', source: 'Weather', title: 'Cloud dip ended', body: 'All 12 strings dropped together 10:05–11:50, so it was weather, not equipment. 28 kWh below forecast.', to: '/production' },
  { id: 'l-8', time: '09:20', source: 'Battery', title: 'Solar took over from the grid', body: 'Battery started charging from 20%. Grid import stopped after 9 h 20 min.', to: '/storage' },
  { id: 'l-9', time: '06:41', source: 'Inverters', title: 'All 4 inverters online', body: 'INV-A to INV-D woke at first light and synchronised with the grid.', to: '/production' },
  { id: 'l-10', time: '01:00', source: 'Battery', title: 'Reached the 20% reserve floor', body: 'Grid carried the site overnight. 40 kWh held back for outages.', to: '/storage' },
]

const sourceOf = (e: LiveEvent) => (e.id.startsWith('rack') ? 'Cold store' : e.id.startsWith('cloud') ? 'Weather' : e.id.startsWith('soc') ? 'Battery' : 'Meter 0441-7762')

export default function AppProvider({ children }: { children: ReactNode }) {
  const [siteId, setSiteId] = useState('wgd')
  const [booked, setBooked] = useState<Record<string, true>>({})
  const [floor, setFloor] = useState(20)
  const [hotTicket, setHotTicket] = useState(false)
  const [readIds, setReadIds] = useState<Record<string, true>>({ 'n-fw': true, 'n-team': true })
  const [toasts, setToasts] = useState<(Toast & { out?: boolean })[]>([])
  const [paletteOpen, setPaletteOpen] = useState(false)
  const seq = useRef(0)
  const [activity, setActivity] = useState<LogEntry[]>(SEED_LOG)
  const [liveNotices, setLiveNotices] = useState<Omit<Notice, 'read' | 'open'>[]>([])
  const onEvent = useCallback((e: LiveEvent, t: number) => {
    const entry = { id: `${e.id}-${t}`, title: e.title, body: e.body, to: e.to, time: clock(t) }
    setActivity((a) => [{ ...entry, source: sourceOf(e) }, ...a].slice(0, 40))
    if (e.level === 'notice') setLiveNotices((n) => (n.some((x) => x.title === e.title) ? n : [{ ...entry, kind: 'system' as const }, ...n].slice(0, 6)))
  }, [])

  const dismiss = useCallback((id: number) => {
    setToasts((ts) => ts.map((t) => (t.id === id ? { ...t, out: true } : t)))
    window.setTimeout(() => setToasts((ts) => ts.filter((t) => t.id !== id)), 200)
  }, [])

  const toast = useCallback((t: ToastInput) => {
    const id = ++seq.current
    setToasts((ts) => [...ts.slice(-2), { tone: 'info', ...t, id }])
    window.setTimeout(() => dismiss(id), t.action || t.tone === 'error' ? 6500 : 4000)
  }, [dismiss])

  const book = useCallback((ids: string[]) => {
    setBooked((b) => { const n = { ...b }; ids.forEach((i) => { n[i] = true }); return n })
  }, [])
  const unbook = useCallback((ids: string[]) => {
    setBooked((b) => { const n = { ...b }; ids.forEach((i) => { delete n[i] }); return n })
  }, [])

  const notices = useMemo<Notice[]>(() => {
    const allBooked = SOILED.every((s) => booked[s])
    const someBooked = SOILED.some((s) => booked[s])
    const live: Notice[] = liveNotices.map((n) => ({ ...n, open: false, read: !!readIds[n.id] }))
    return [...live, ...BASE_NOTICES.map((n) => {
      if (n.id === 'n-soil') {
        const body = allBooked
          ? `Cleaning booked with ${CONTRACTOR.company} for ${CLEANING_DAY}. Expect about +26 kWh a day afterwards.`
          : someBooked
            ? `${SOILED.filter((s) => !booked[s]).join(', ')} still needs a cleaning visit. The other is booked for ${CLEANING_DAY}.`
            : n.body
        return { ...n, body, open: !allBooked, read: !!readIds[n.id] }
      }
      if (n.id === 'n-hot' && hotTicket) {
        return { ...n, body: `Ticket ${HOT_TICKET} raised with ${CONTRACTOR.tech}, ${CONTRACTOR.company}. ${CONTRACTOR.sla}.`, open: false, read: !!readIds[n.id] }
      }
      return { ...n, open: n.kind === 'alert', read: !!readIds[n.id] }
    })]
  }, [booked, readIds, hotTicket, liveNotices])

  const markRead = useCallback((id: string) => setReadIds((r) => ({ ...r, [id]: true })), [])
  const markAllRead = useCallback(() => setReadIds(Object.fromEntries([...BASE_NOTICES, ...liveNotices].map((n) => [n.id, true])) as Record<string, true>), [liveNotices])

  const value = useMemo<AppState>(() => ({
    siteId, setSiteId, booked, book, unbook, hotTicket, setHotTicket, floor, setFloor, notices, markRead, markAllRead,
    openAlerts: notices.filter((n) => n.open).length, toast, paletteOpen, setPaletteOpen, activity,
  }), [siteId, booked, book, unbook, hotTicket, floor, notices, markRead, markAllRead, toast, paletteOpen, activity])

  return (
    <AppContext.Provider value={value}>
      <LiveProvider onEvent={onEvent}>{children}</LiveProvider>
      <div className="hx-toasts" role="status" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={t.out ? 'hx-toast out' : 'hx-toast'}>
            <span className={t.tone === 'success' ? 'hx-t-ico ok' : t.tone === 'error' ? 'hx-t-ico err' : 'hx-t-ico'}>{t.tone === 'success' ? <Check size={16} strokeWidth={2.4} /> : t.tone === 'error' ? <AlertTriangle size={15} /> : <Info size={16} />}</span>
            <div className="hx-t-body">
              <div>{t.title}</div>
              {t.sub && <div className="hx-t-sub">{t.sub}</div>}
            </div>
            {t.action && <button onClick={() => { t.action?.run(); dismiss(t.id) }}>{t.action.label}</button>}
            <button aria-label="Dismiss" onClick={() => dismiss(t.id)} style={{ display: 'flex', padding: 7 }}><X size={15} /></button>
          </div>
        ))}
      </div>
    </AppContext.Provider>
  )
}
