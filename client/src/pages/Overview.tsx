import './Overview.css'
import { useRef, useState } from 'react'
import type { CSSProperties, KeyboardEvent, ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowDown, ArrowUp, CalendarCheck, Copy, ExternalLink, Loader2, SearchX, X } from 'lucide-react'
import { useMe } from '../state/auth'
import { useLive } from '../state/live'
import { CAPACITY_KWP, clock, inThisLight, withLive } from '../data/telemetry'
import Seg from '../ui/Seg'
import Menu from '../ui/Menu'
import Tip from '../ui/Tip'
import CountUp from '../ui/CountUp'
import { CardSkeleton, Empty } from '../ui/Layout'
import { usePageReady, usePending, failOnce } from '../ui/hooks'
import { useApp, SOILED, CLEANING_DAY } from '../state/context'
import { CONTRACTOR } from '../data/org'

type Hour = { h: number; p: number; f: number; l: number; b: number; g: number; why: string; now?: boolean; rest?: number; fc?: boolean }
type Kind = 'sun' | 'part' | 'haze'
type StringRec = { id: string; inv: string; roof: string; now: number; today: number; temp: number; days: number; bad?: boolean }
type WHour = { t: string; k: Kind; temp: number; sun: number; kwh: number }
type WDay = { day: string; date: string; full: string; k: Kind; cond: string; hi: number; lo: number; cloud: number; rain: number; wind: string; kwh: number; why: string }
type Tab = 'all' | 'att' | 'ok'
type SortKey = 'id' | 'now' | 'vs' | 'today' | 'days'
type Bar = { cls: string; h: number | string }


const HOURS: Hour[] = [
  { h: 5, p: 0, f: 0, l: 22, b: 0, g: -22, why: 'Before sunrise. The battery was already at its 20% floor, so the grid covered the site.' },
  { h: 6, p: 2, f: 2, l: 26, b: 0, g: -24, why: 'Sunrise at 06:12. Output was far below site load, so the grid made up the difference.' },
  { h: 7, p: 13, f: 14, l: 34, b: 0, g: -21, why: 'Morning ramp-up, on forecast. The grid still covered most of the site.' },
  { h: 8, p: 33, f: 34, l: 44, b: 0, g: -11, why: 'On forecast. Solar covered three quarters of site load.' },
  { h: 9, p: 55, f: 56, l: 48, b: 7, g: 0, why: 'From 09:20 solar covered the whole site, and the surplus started charging the battery.' },
  { h: 10, p: 58, f: 74, l: 50, b: 8, g: 0, why: 'A cloud band from 10:05 cut light levels. All 12 strings dropped together, so this is weather, not equipment.' },
  { h: 11, p: 58, f: 86, l: 52, b: 6, g: 0, why: 'The same cloud band, clearing at 11:50. Output was 28 kWh short of forecast.' },
  { h: 12, p: 88, f: 90, l: 50, b: 30, g: 8, why: 'Clear sky. The battery charged at its 30 kW limit and 8 kWh went to the grid.' },
  { h: 13, p: 57, f: 88, l: 34, b: 20, g: 3, now: true, rest: 29, why: 'In progress, 40 of 60 minutes. Output is on forecast and the battery is charging at its 30 kW limit.' },
  { h: 14, p: 78, f: 78, l: 52, b: 26, g: 0, fc: true, why: 'Forecast. The battery should reach 74% by 15:00.' },
  { h: 15, p: 60, f: 60, l: 50, b: 10, g: 0, fc: true, why: 'Forecast. The battery should peak at 79% as output falls toward site load.' },
  { h: 16, p: 38, f: 38, l: 46, b: -8, g: 0, fc: true, why: 'Forecast. Solar drops below site load around 15:50 and the battery takes over.' },
  { h: 17, p: 16, f: 16, l: 40, b: -24, g: 0, fc: true, why: 'Forecast. The battery covers most of the site as output fades.' },
  { h: 18, p: 2, f: 2, l: 34, b: -32, g: 0, fc: true, why: 'Forecast. Sunset at 18:04; the battery carries the site.' },
  { h: 19, p: 0, f: 0, l: 30, b: -30, g: 0, fc: true, why: 'Forecast. The battery carries the site after dark.' },
  { h: 20, p: 0, f: 0, l: 28, b: -23, g: -5, fc: true, why: 'Forecast. The battery reaches its 20% floor around 20:50, then the grid covers the night.' },
]
// [short, long, total MWh, used MWh, exported MWh, saved $]
const MONTHS: [string, string, number, number, number, number][] = [
  ['Jan', 'January', 18.4, 16.7, 1.7, 3626], ['Feb', 'February', 17.6, 16.2, 1.4, 3500],
  ['Mar', 'March', 18.9, 17.2, 1.7, 3731], ['Apr', 'April', 17.2, 16.0, 1.2, 3444],
  ['May', 'May', 15.6, 14.8, 0.8, 3164], ['Jun', 'June', 13.1, 12.6, 0.5, 2681],
  ['Jul', 'July', 12.2, 11.8, 0.4, 2506], ['Aug', 'August', 12.6, 12.1, 0.5, 2576],
  ['Sep', 'September', 13.4, 12.7, 0.7, 2716], ['Oct', 'October', 15.8, 14.7, 1.1, 3164],
  ['Nov', 'November', 17.1, 15.7, 1.4, 3395], ['Dec', 'December', 6.7, 6.5, 0.2, 1379],
]
const DEC_FORECAST = 18.9
const STRINGS: StringRec[] = [
  { id: 'S-01', inv: 'INV-A', roof: 'South roof', now: 7.5, today: 31.4, temp: 41, days: 18 },
  { id: 'S-02', inv: 'INV-A', roof: 'South roof', now: 7.6, today: 31.9, temp: 42, days: 18 },
  { id: 'S-03', inv: 'INV-A', roof: 'South roof', now: 7.4, today: 31.2, temp: 41, days: 18 },
  { id: 'S-04', inv: 'INV-B', roof: 'South roof', now: 7.5, today: 31.6, temp: 43, days: 18 },
  { id: 'S-05', inv: 'INV-B', roof: 'South roof', now: 7.6, today: 31.8, temp: 42, days: 18 },
  { id: 'S-06', inv: 'INV-B', roof: 'West roof', now: 7.3, today: 31.0, temp: 40, days: 18 },
  { id: 'S-07', inv: 'INV-C', roof: 'Annex roof', now: 5.6, today: 24.6, temp: 39, days: 94, bad: true },
  { id: 'S-08', inv: 'INV-C', roof: 'Annex roof', now: 5.9, today: 23.4, temp: 39, days: 94, bad: true },
  { id: 'S-09', inv: 'INV-C', roof: 'East roof', now: 7.5, today: 31.7, temp: 40, days: 18 },
  { id: 'S-10', inv: 'INV-D', roof: 'West roof', now: 7.4, today: 31.5, temp: 41, days: 18 },
  { id: 'S-11', inv: 'INV-D', roof: 'West roof', now: 7.6, today: 32.0, temp: 42, days: 18 },
  { id: 'S-12', inv: 'INV-D', roof: 'West roof', now: 7.5, today: 31.9, temp: 41, days: 18 },
]
const WHOURS: WHour[] = [
  { t: '14:00', k: 'sun', temp: 30, sun: 690, kwh: 78 },
  { t: '15:00', k: 'sun', temp: 30, sun: 520, kwh: 60 },
  { t: '16:00', k: 'part', temp: 29, sun: 330, kwh: 38 },
  { t: '17:00', k: 'sun', temp: 28, sun: 140, kwh: 16 },
  { t: '18:00', k: 'haze', temp: 27, sun: 20, kwh: 2 },
]
const WDAYS: WDay[] = [
  { day: 'Sun', date: '13', full: 'Sun 13 Dec', k: 'sun', cond: 'Clear', hi: 31, lo: 22, cloud: 5, rain: 0, wind: '8 km/h NE', kwh: 631, why: 'Clear and dry all day. Heat on the panels is the main thing holding output back.' },
  { day: 'Mon', date: '14', full: 'Mon 14 Dec', k: 'sun', cond: 'Clear', hi: 31, lo: 22, cloud: 10, rain: 0, wind: '6 km/h E', kwh: 634, why: 'Calm and dry, so a good day for the S-07 and S-08 cleaning. Cleaning adds about 26 kWh a day, which isn’t in this forecast yet.' },
  { day: 'Tue', date: '15', full: 'Tue 15 Dec', k: 'haze', cond: 'Light haze', hi: 30, lo: 23, cloud: 20, rain: 0, wind: '11 km/h N', kwh: 630, why: 'Thin haze in the morning should burn off by 11:00, costing only a few kWh.' },
  { day: 'Wed', date: '16', full: 'Wed 16 Dec', k: 'part', cond: 'Mostly sunny', hi: 31, lo: 23, cloud: 15, rain: 10, wind: '9 km/h NE', kwh: 633, why: 'A few clouds after 15:00, when output is already falling. Little effect on the day.' },
  { day: 'Thu', date: '17', full: 'Thu 17 Dec', k: 'sun', cond: 'Clear', hi: 32, lo: 23, cloud: 5, rain: 0, wind: '7 km/h E', kwh: 635, why: 'The clearest day of the week. Expect a midday peak near 90 kW.' },
  { day: 'Fri', date: '18', full: 'Fri 18 Dec', k: 'haze', cond: 'Dust haze', hi: 30, lo: 22, cloud: 35, rain: 10, wind: '14 km/h N', kwh: 629, why: 'Dusty north wind brings haze and may dirty the panels again. Worth checking the Annex strings on Saturday.' },
  { day: 'Sat', date: '19', full: 'Sat 19 Dec', k: 'part', cond: 'Mostly sunny', hi: 31, lo: 22, cloud: 15, rain: 5, wind: '9 km/h NE', kwh: 632, why: 'Haze clears overnight; a normal sunny day with a few afternoon clouds.' },
]
const EXPECTED = 7.4
const PX = 2.4
const PTS: [number, number][] = [
  [4.5, 0],
  ...HOURS.map((o): [number, number] => [o.h + 0.5, o.now ? o.p + (o.rest ?? 0) : o.p]),
  [21.5, 0],
]
function powerAt(t: number): number {
  for (let i = 0; i < PTS.length - 1; i++) {
    if (t <= PTS[i + 1][0]) {
      const a = PTS[i], b = PTS[i + 1]
      return a[1] + (b[1] - a[1]) * (t - a[0]) / (b[0] - a[0])
    }
  }
  return 0
}
function pad(n: number): string { return (n < 10 ? '0' : '') + n }
function signed(n: number): string { return (n > 0 ? '+' : n < 0 ? '−' : '') + Math.abs(n) }
function money(n: number): string { return '$' + n.toLocaleString('en-US') }

function WeatherIcon({ kind }: { kind: Kind }) {
  const common = { width: 26, height: 26, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true } as const
  if (kind === 'sun') {
    return <svg {...common}><circle cx="12" cy="12" r="4.2" /><path d="M12 2.8v2.2M12 19v2.2M2.8 12H5M19 12h2.2M5.5 5.5l1.6 1.6M16.9 16.9l1.6 1.6M5.5 18.5l1.6-1.6M16.9 7.1l1.6-1.6" /></svg>
  }
  if (kind === 'part') {
    return <svg {...common}><path d="M8 3.5v1.6M3.4 8.1H1.8M4.7 4.9l1.1 1.1M12.4 4.9l-1.1 1.1" /><path d="M5.4 11A3.6 3.6 0 1 1 11.2 6.8" /><path d="M8.5 19.5h9a3.5 3.5 0 0 0 .4-7 5 5 0 0 0-9.6 1.2A2.9 2.9 0 0 0 8.5 19.5z" /></svg>
  }
  return <svg {...common}><circle cx="12" cy="9.5" r="3.6" /><path d="M12 2.5v1.6M5.5 5.5l1.1 1.1M18.5 5.5l-1.1 1.1M3.5 9.5h1.6M18.9 9.5h1.6M4 15.5h16M6 19h12" /></svg>
}


const REPORT_FILE = 'Northvale-WGD-2026-12-12-day.pdf'
const TAB_OPTS: { value: Tab; label: string }[] = [
  { value: 'all', label: 'All · 12' },
  { value: 'att', label: 'Needs attention · ' + STRINGS.filter((s) => s.bad).length },
  { value: 'ok', label: 'Normal · ' + STRINGS.filter((s) => !s.bad).length },
]

/** ArrowLeft/ArrowRight moves focus between the chart columns. */
function arrowNav(e: KeyboardEvent<HTMLElement>, sel: string) {
  if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return
  const els = Array.from(e.currentTarget.querySelectorAll<HTMLElement>(sel))
  const i = els.findIndex((el) => el === document.activeElement)
  if (i < 0) return
  e.preventDefault()
  els[Math.max(0, Math.min(els.length - 1, i + (e.key === 'ArrowRight' ? 1 : -1)))].focus()
}

export default function Overview() {
  const me = useMe()
  const L = useLive()
  const ready = usePageReady('overview')
  const navigate = useNavigate()
  const { booked, book, unbook, toast } = useApp()
  const [hour, setHour] = useState(8)
  const [hovH, setHovH] = useState<number | null>(null)
  const [month, setMonth] = useState(11)
  const [hovM, setHovM] = useState<number | null>(null)
  const [tab, setTab] = useState<Tab>('all')
  const [q, setQ] = useState('')
  const [sort, setSort] = useState<{ key: SortKey; dir: 1 | -1 } | null>(null)
  const [report, setReport] = useState(false)
  const [wday, setWday] = useState(0)
  const [busy, setBusy] = useState<string[]>([])
  const [bookPending, runBook] = usePending()
  const [reportPending, runReport] = usePending()
  const search = useRef<HTMLInputElement>(null)

  const tipH = hovH ?? hour
  const hcols = HOURS.map((o, i) => {
    const sel = hour === i
    const dip = !o.fc && !o.now && o.f > 0 && o.p / o.f < 0.8
    let top = 0
    const qs = [0, 1, 2, 3].map((qi) => {
      const v = powerAt(o.h + (qi + 0.5) / 4)
      const H = Math.max(8, Math.round(v * PX))
      const isFc = o.fc || (o.now && qi >= 2)
      const cls = sel ? 'qs k' : (v < 1 ? 'qs n' : 'qs g')
      let segs: Bar[]
      if (isFc && H > 30) {
        const n = Math.max(2, Math.round((H + 4) / 58))
        const ph = ((H - 4 * (n - 1)) / n).toFixed(1)
        segs = []
        for (let k = 0; k < n; k++) segs.push({ cls, h: ph })
      } else {
        segs = [{ cls, h: H }]
      }
      top = Math.max(top, H)
      return { segs }
    })
    const dipPct = dip ? Math.round((1 - o.p / o.f) * 100) : 0
    const span = pad(o.h) + ':00–' + pad(o.h + 1) + ':00'
    const val = o.now ? o.p + ' kWh so far' : (o.fc ? o.p + ' kWh est.' : o.p + ' kWh')
    return {
      cls: sel ? 'col on' : 'col', sel, showTip: tipH === i, lab: pad(o.h) + ':00', qs,
      dip, showDip: dip && tipH !== i, dipLab: '−' + dipPct + '%', dipLong: dipPct + '% below forecast',
      chipB: top + 10, tipB: Math.max(top - 64, 16),
      tipSpan: span + (o.now ? ' · so far' : (o.fc ? ' · forecast' : '')), tipVal: o.p + ' kWh',
      tipCls: i >= HOURS.length - 3 ? 'tip2 l' : 'tip2 r',
      aria: span + ', ' + val + (dip ? ', ' + dipPct + ' percent below forecast' : ''),
      pick: () => setHour(i),
    }
  })

  const ho = HOURS[hour]
  const bTxt = ho.b > 0 ? '+' + ho.b + ' kWh charged' : (ho.b < 0 ? Math.abs(ho.b) + ' kWh used' : '0 kWh')
  const gTxt = ho.g > 0 ? ho.g + ' kWh exported' : (ho.g < 0 ? Math.abs(ho.g) + ' kWh imported' : '0 kWh')
  const hs = {
    kind: ho.now ? 'Hour · in progress' : (ho.fc ? 'Hour · forecast' : 'Hour'),
    span: pad(ho.h) + ':00–' + pad(ho.h + 1) + ':00',
    pLabel: ho.now ? 'Produced so far' : (ho.fc ? 'Expected output' : 'Produced'),
    p: ho.p, f: ho.f + ' kWh', l: ho.l, b: bTxt, g: gTxt, why: ho.why,
  }

  const tipM = hovM ?? month
  const mcols = MONTHS.map((m, i) => {
    const sel = month === i
    const isDec = i === 11
    const showEx = m[4] >= 0.5
    const blocks: Bar[] = [{ cls: 'mb ' + (sel ? 'mk' : 'mg'), h: Math.round((showEx ? m[3] : m[2]) * 10) }]
    if (showEx) blocks.push({ cls: 'mb mg2', h: Math.max(10, Math.round(m[4] * 10) - 4) })
    if (isDec) blocks.push({ cls: 'mb ' + (sel ? 'mhk' : 'mh'), h: Math.round((DEC_FORECAST - m[2]) * 10) - 4 })
    let top = 0
    blocks.forEach((bk, k) => { top += Number(bk.h) + (k ? 4 : 0) })
    return {
      cls: sel ? 'col on' : 'col', sel, showTip: tipM === i, lab: m[0], blocks,
      tipB: top + 10, tipCls: i >= 10 ? 'tip tr' : 'tip', tip: money(m[5]),
      tipSub: (isDec ? 'saved so far' : 'saved in ' + m[0]) + ' · ' + m[2] + ' MWh',
      aria: m[1] + (isDec ? ', 12 days so far' : '') + ', ' + m[2] + ' megawatt hours produced',
      pick: () => setMonth(i),
    }
  })
  const mm = MONTHS[month]
  const ms = {
    name: month === 11 ? 'Dec · 12 days' : mm[1],
    total: mm[2], used: Math.round(mm[3] / mm[2] * 100) + '%', saved: money(mm[5]),
  }

  const badIds: string[] = [...SOILED]
  const openIds = badIds.filter((id) => !booked[id])
  const openCount = openIds.length
  const needsCleaning = openCount > 0
  const allBooked = openCount === 0

  const bookStrings = async (ids: string[]) => {
    const todo = ids.filter((id) => !booked[id])
    if (!todo.length || bookPending) return
    setBusy(todo)
    const fail = failOnce('clearfield-schedule')
    try {
      await runBook({ ms: 1100, fail })
      book(todo)
      toast({
        title: 'Cleaning booked for ' + todo.join(' and '),
        sub: CONTRACTOR.company + ' · ' + CONTRACTOR.tech + ' · ' + CLEANING_DAY,
        tone: 'success',
        action: { label: 'Undo', run: () => unbook(todo) },
      })
    } catch {
      toast({
        title: CONTRACTOR.company.split(' ')[0] + '’s scheduling system didn’t respond',
        sub: 'Nothing was booked for ' + todo.join(' and ') + '.',
        tone: 'error',
        action: { label: 'Try again', run: () => { void bookStrings(todo) } },
      })
    } finally {
      setBusy([])
    }
  }
  const cancelStrings = (ids: string[]) => {
    unbook(ids)
    toast({ title: 'Cleaning cancelled for ' + ids.join(' and '), sub: 'Clearfield has been told. You can rebook any time.', action: { label: 'Undo', run: () => book(ids) } })
  }

  const query = q.toLowerCase().trim()
  const expNow = inThisLight(L, EXPECTED)
  const filtered = withLive(STRINGS, L).filter((s) => {
    if (tab === 'att' && !s.bad) return false
    if (tab === 'ok' && s.bad) return false
    if (!query) return true
    return (s.id + ' ' + s.inv + ' ' + s.roof).toLowerCase().indexOf(query) >= 0
  })
  const list = sort
    ? [...filtered].sort((a, b) => {
        const va = sort.key === 'id' ? a.id : sort.key === 'vs' ? a.now : a[sort.key]
        const vb = sort.key === 'id' ? b.id : sort.key === 'vs' ? b.now : b[sort.key]
        return (va < vb ? -1 : va > vb ? 1 : 0) * sort.dir
      })
    : filtered
  const rows = list.map((s) => {
    const pct = Math.round((s.now / expNow - 1) * 100)
    const isB = !!booked[s.id]
    let status = 'Normal'
    let stCls = 'chip cn'
    if (s.bad) { status = isB ? 'Cleaning ' + CLEANING_DAY : 'Soiling likely'; stCls = isB ? 'chip cg' : 'chip cp' }
    return {
      id: s.id, where: s.roof + ' · ' + s.inv, now: s.now.toFixed(1), today: s.today.toFixed(1), temp: s.temp,
      w: (s.now / 10 * 100).toFixed(0) + '%', barColor: s.bad ? '#E5484D' : 'var(--n-bd)',
      vs: signed(pct) + '%', vsTip: s.now.toFixed(1) + ' kW against ' + expNow.toFixed(1) + ' kW expected at ' + Math.round(L.irradiance) + ' W/m²',
      bad: !!s.bad, ok: !s.bad,
      cleaned: s.days + ' days ago', cleanColor: s.days > 60 ? 'var(--red-ink)' : 'var(--n-0a)',
      status, stCls,
      canBook: !!s.bad && !isB, isBooked: !!s.bad && isB, busy: busy.includes(s.id),
    }
  })
  const clearFilters = () => { setTab('all'); setQ('') }
  const sortBy = (key: SortKey) => setSort((cur) => (cur && cur.key === key ? (cur.dir === 1 ? { key, dir: -1 } : null) : { key, dir: 1 }))
  const sortHead = (key: SortKey, label: string) => {
    const on = sort?.key === key
    return (
      <button type="button" className="lnk" onClick={() => sortBy(key)} aria-label={'Sort by ' + label}
        style={{ padding: 0, textDecoration: 'none', color: on ? 'var(--n-0a)' : 'var(--n-6b)', fontSize: 14, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
        {label}{on && sort && (sort.dir === 1 ? <ArrowUp size={13} /> : <ArrowDown size={13} />)}
      </button>
    )
  }

  const goStrings = (focusSearch = false) => {
    document.getElementById('strings')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    if (focusSearch) window.setTimeout(() => search.current?.focus({ preventScroll: true }), 450)
  }

  const wDays = WDAYS.map((d, i) => {
    const sel = wday === i
    return {
      ...d, w: Math.round(d.kwh / 700 * 100) + '%', sel, cls: sel ? 'wday on' : 'wday',
      aria: d.full + ', ' + d.cond + ', high ' + d.hi + ', low ' + d.lo + ', ' + d.kwh + ' kilowatt hours expected',
      tip: d.full + ' · ' + d.cond + ' · ' + d.kwh + ' kWh · cloud ' + d.cloud + '%',
      pick: () => setWday(i),
    }
  })
  const wd = WDAYS[wday]

  const makeReport = async () => {
    if (reportPending) return
    await runReport({ ms: 1400 })
    setReport(true)
    toast({ title: 'Day report ready', sub: REPORT_FILE + ' · 2 pages', tone: 'success' })
  }
  const reportCls = report && !reportPending ? 'btn2 done' : 'btn2'
  const reportLabel = reportPending ? 'Generating…' : (report ? 'Report ready' : 'Day report')
  const empty = rows.length === 0

  const dotStyle = (left: string, top: string, color: string): CSSProperties => ({ position: 'absolute', left, top, width: 11, height: 11, margin: '-5.5px 0 0 -5.5px', borderRadius: '50%', background: 'var(--n-ff)', border: '2px solid ' + color })
  const maxLabel: CSSProperties = { position: 'absolute', right: 4, top: 2, fontSize: 13, color: 'var(--n-6b)' }
  const kStyle = (k: number) => ({ '--k': k }) as CSSProperties
  const flash = (key: string | number, children: ReactNode) => <span key={key} className="hx-flash">{children}</span>
  const trendSvg = (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 8l5.5 6 3.5-3.5L19 16M19 16h-4.5M19 16v-4.5" /></svg>
  )
  const sk = <CardSkeleton rows={4} />

  return (
    <>
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between', gap: 16, marginBottom: 14 }}>
        <div>
          <div style={{ fontSize: 15.5, color: 'var(--n-4d)' }}>Saturday, 12 December 2026</div>
          <h1 style={{ margin: '8px 0 0', fontSize: 40, fontWeight: 500, letterSpacing: '-0.03em', lineHeight: 1.1 }}>Good afternoon, {me.name.split(' ')[0]}</h1>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <a className="circ" href="#strings" aria-label="Search strings" onClick={(e) => { e.preventDefault(); goStrings(true) }}><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5" /><path d="M20 20l-4.2-4.2" /></svg></a>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 10, height: 46, padding: '0 20px 0 16px', borderRadius: 23, background: 'var(--n-ff)', fontSize: 15.5, whiteSpace: 'nowrap' }}><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z" /><circle cx="12" cy="10" r="2.3" /></svg>Westgate Depot · 120 kWp</span>
        </div>
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, alignItems: 'stretch' }}>
        <section className="card" aria-label="Solar output now" style={{ flex: '1.75 1 520px', display: 'flex', flexDirection: 'column' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
            <span className="ct">Solar output now</span>
            <span className="mini"><span className="ldot hx-live" />Live · {clock(L.t)}</span>
          </div>
          {!ready ? sk : <>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginTop: 18, flexWrap: 'wrap' }}>
            <span className="big"><CountUp value={L.solar} decimals={1} /><span className="unit">kW</span></span>
            <span className="mini tnum">{Math.round((L.solar / CAPACITY_KWP) * 100)}% of {CAPACITY_KWP} kWp</span>
          </div>
          <div style={{ marginTop: 16 }}>
            {needsCleaning && (
              <a className="dchip" href="#strings" style={{ color: 'var(--n-2b)' }} onClick={(e) => { e.preventDefault(); setTab('att'); goStrings() }}><span className="ddn"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><path d="M12 6v7.5M12 18v.2" /></svg></span>S-07 and S-08 are 20–24% below expected · likely soiling<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6" /></svg></a>
            )}
            {allBooked && (
              <span className="dchip"><span className="dup"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg></span>Cleaning booked for S-07 and S-08 · Monday 14 Dec</span>
            )}
          </div>
          <div className="fs" style={{ gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', marginTop: 20 }}>
            <div className="fc"><div className="fl">Site load</div><div className="fv"><CountUp value={L.load} decimals={1} duration={600} /> kW</div></div>
            <div className="fc"><div className="fl">Battery · {Math.round(L.soc)}%</div><div className="fv">{L.battery >= 0 ? '+' : '−'}<CountUp value={Math.abs(L.battery)} decimals={1} duration={600} /> kW</div></div>
            <div className="fc"><div className="fl">{L.grid >= 0 ? 'Grid export' : 'Grid import'}</div><div className="fv"><CountUp value={Math.abs(L.grid)} decimals={1} duration={600} /> kW</div></div>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 'auto', paddingTop: 22 }}>
            {needsCleaning && (
              <button className="btn1" disabled={bookPending} onClick={() => { void bookStrings(openIds) }}>
                {bookPending
                  ? <><Loader2 size={20} className="hx-spin" />Booking…</>
                  : <><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 3.5c3 3.6 5.5 6.6 5.5 9.6a5.5 5.5 0 0 1-11 0c0-3 2.5-6 5.5-9.6z" /><path d="M9.5 14a2.6 2.6 0 0 0 2.5 2.5" /></svg>Book cleaning · {openCount} {openCount === 1 ? 'string' : 'strings'}</>}
              </button>
            )}
            {allBooked && (
              <button className="btn2 done" onClick={() => cancelStrings(badIds)} aria-label="Cleaning booked. Click to cancel."><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>Cleaning booked</button>
            )}
            <button className={reportCls} disabled={reportPending} onClick={() => { void makeReport() }}>
              {reportPending
                ? <Loader2 size={19} className="hx-spin" />
                : <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6.5 3.5h7l4 4v13h-11z" /><path d="M13.5 3.5v4h4M9 12.5h6M9 16h4" /></svg>}
              {reportLabel}
            </button>
          </div>
          </>}
        </section>

        <section className="card" aria-label="Energy today" style={{ flex: '1 1 290px', display: 'flex', flexDirection: 'column' }}>
          <span className="ct">Energy today</span>
          <span className="cs">Produced so far, then forecast to sunset</span>
          {!ready ? sk : <>
          <div style={{ position: 'relative', height: 128, margin: '14px -4px 0' }}>
            <svg viewBox="0 0 300 120" preserveAspectRatio="none" width="100%" height="100%" aria-hidden="true" style={{ display: 'block', overflow: 'visible' }}>
              <path d="M0 116 H300" style={{ stroke: 'var(--n-f0)' }} strokeWidth="1" vectorEffect="non-scaling-stroke" />
              <path d="M0.0 116.0 C3.6 115.9 14.3 116.1 21.4 115.7 C28.6 115.3 35.7 114.8 42.9 113.5 C50.0 112.2 57.1 110.5 64.3 108.0 C71.4 105.6 78.6 102.1 85.7 98.9 C92.9 95.8 100.0 92.5 107.1 89.3 C114.3 86.1 121.4 83.8 128.6 79.7 C135.7 75.7 140.5 69.2 150.0 65.2 C159.5 61.2 179.8 57.3 185.7 55.7" fill="none" stroke="#16A34A" strokeWidth="2.2" strokeLinecap="round" vectorEffect="non-scaling-stroke" pathLength={1} className="ov-draw" />
              <path d="M185.7 55.7 C186.9 54.9 188.1 53.9 192.9 50.9 C197.6 48.0 207.1 41.8 214.3 38.0 C221.4 34.2 228.6 30.8 235.7 28.1 C242.9 25.3 250.0 23.3 257.1 21.8 C264.3 20.3 271.4 19.6 278.6 19.1 C285.7 18.6 296.4 18.8 300.0 18.8" fill="none" style={{ stroke: 'var(--n-a3)' }} strokeWidth="1.8" strokeDasharray="4 4" strokeLinecap="round" vectorEffect="non-scaling-stroke" className="ov-fade" />
              <path d="M185.7 0 V116" style={{ stroke: 'var(--n-c9)' }} strokeWidth="1" strokeDasharray="3 4" vectorEffect="non-scaling-stroke" />
            </svg>
            <span className="hx-pop-in" style={{ ...dotStyle('61.9%', '46.4%', '#16A34A'), ...kStyle(40) }} />
            <span style={maxLabel}>587 kWh expected</span>
          </div>
          <div style={{ marginTop: 'auto', paddingTop: 16 }}>
            <span className="big"><CountUp value={L.today.solar} /><span className="unit">kWh</span></span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 14, flexWrap: 'wrap' }}><span className="ddn">{trendSvg}</span><span className="pct">−8%</span><span style={{ fontSize: 14.5, color: 'var(--n-6b)' }}>vs 638 kWh forecast</span></div>
          </div>
          </>}
        </section>

        <section className="card" aria-label="Grid import today" style={{ flex: '1 1 290px', display: 'flex', flexDirection: 'column' }}>
          <span className="ct">Grid import today</span>
          <span className="cs">Bought from the grid since midnight</span>
          {!ready ? sk : <>
          <div style={{ position: 'relative', height: 128, margin: '14px -4px 0' }}>
            <svg viewBox="0 0 300 120" preserveAspectRatio="none" width="100%" height="100%" aria-hidden="true" style={{ display: 'block', overflow: 'visible' }}>
              <path d="M0 116 H300" style={{ stroke: 'var(--n-f0)' }} strokeWidth="1" vectorEffect="non-scaling-stroke" />
              <path d="M0.0 116.0 C2.1 115.9 8.3 116.4 12.5 115.2 C16.7 113.6 20.8 109.2 25.0 106.2 C29.2 103.2 33.3 100.2 37.5 97.2 C41.7 94.3 45.8 91.3 50.0 88.3 C54.2 85.3 58.3 82.3 62.5 79.3 C66.7 76.3 70.8 73.5 75.0 70.3 C79.2 67.2 83.3 63.6 87.5 60.6 C91.7 57.5 95.8 54.2 100.0 52.0 C104.2 49.8 106.0 47.6 112.5 47.5 C124.3 47.5 161.1 47.5 170.8 47.5" fill="none" stroke="#E5484D" strokeWidth="2.2" strokeLinecap="round" vectorEffect="non-scaling-stroke" pathLength={1} className="ov-draw" />
              <path d="M170.8 47.5 C181.9 47.5 224.3 47.5 237.5 47.5 C241.7 47.5 245.8 47.5 250.0 47.5 C254.2 47.2 258.3 47.6 262.5 45.5 C266.7 43.4 270.8 38.3 275.0 34.9 C279.2 31.5 283.3 28.2 287.5 25.1 C291.7 22.0 297.9 17.6 300.0 16.1" fill="none" style={{ stroke: 'var(--n-a3)' }} strokeWidth="1.8" strokeDasharray="4 4" strokeLinecap="round" vectorEffect="non-scaling-stroke" className="ov-fade" />
              <path d="M170.8 0 V116" style={{ stroke: 'var(--n-c9)' }} strokeWidth="1" strokeDasharray="3 4" vectorEffect="non-scaling-stroke" />
            </svg>
            <span className="hx-pop-in" style={{ ...dotStyle('56.9%', '39.6%', '#E5484D'), ...kStyle(40) }} />
            <span style={maxLabel}>245 kWh by midnight</span>
          </div>
          <div style={{ marginTop: 'auto', paddingTop: 16 }}>
            <span className="big"><CountUp value={L.today.import} /><span className="unit">kWh</span></span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 14, flexWrap: 'wrap' }}><span className="dup">{trendSvg}</span><span className="pct">−12%</span><span style={{ fontSize: 14.5, color: 'var(--n-6b)' }}>vs 191 kWh last Saturday</span></div>
          </div>
          </>}
        </section>
      </div>

      <section className="card" aria-label="Today, hour by hour">
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-start', justifyContent: 'space-between', gap: '12px 24px' }}>
          <div>
            <div className="ct">Today, hour by hour</div>
            <div className="cs">Solar output in 15-minute bars. Pick an hour to see where its energy went.</div>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px 18px', paddingTop: 4 }}>
            <span className="lg"><span style={{ width: 8, height: 16, borderRadius: 4, background: 'var(--n-e5)' }} />Produced</span>
            <span className="lg"><span style={{ display: 'inline-flex', flexDirection: 'column', gap: 3 }}><span style={{ width: 8, height: 6, borderRadius: 3, background: 'var(--n-bd)' }} /><span style={{ width: 8, height: 6, borderRadius: 3, background: 'var(--n-bd)' }} /></span>Forecast</span>
            <span className="lg"><span style={{ width: 8, height: 16, borderRadius: 4, background: 'var(--n-0a)' }} />Selected hour</span>
            <span className="lg"><span className="dipc" style={{ position: 'static', transform: 'none', height: 20, fontSize: 12, padding: '0 6px' }}>−22%</span>Below forecast</span>
          </div>
        </div>

        {!ready ? <CardSkeleton rows={3} chart={300} /> : <>
        <div style={{ overflowX: 'auto', marginTop: 18 }}>
          <div style={{ display: 'flex', gap: 12, minWidth: 760 }}>
            <div style={{ position: 'relative', width: 52, flex: 'none', height: 300 }}>
              <span className="yl" style={{ bottom: 0 }}>0</span>
              <span className="yl" style={{ bottom: 60 }}>25</span>
              <span className="yl" style={{ bottom: 120 }}>50</span>
              <span className="yl" style={{ bottom: 180 }}>75</span>
              <span className="yl" style={{ bottom: 240 }}>100</span>
              <span className="yl" style={{ bottom: 284, color: 'var(--n-8a)' }}>kW</span>
            </div>
            <div style={{ position: 'relative', flex: 1, minWidth: 0 }}>
              <div style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 300, pointerEvents: 'none' }}>
                <span className="gl" style={{ bottom: 0 }} /><span className="gl" style={{ bottom: 60 }} /><span className="gl" style={{ bottom: 120 }} /><span className="gl" style={{ bottom: 180 }} /><span className="gl" style={{ bottom: 240 }} />
              </div>
              <div style={{ position: 'relative', display: 'flex' }} onKeyDown={(e) => arrowNav(e, 'button.col')}>
                {hcols.map((c, ci) => (
                  <button key={c.lab} className={c.cls} onClick={c.pick} aria-pressed={c.sel} aria-label={c.aria}
                    onMouseEnter={() => setHovH(ci)} onMouseLeave={() => setHovH(null)} onFocus={() => setHovH(ci)} onBlur={() => setHovH(null)}>
                    <span className="plot" style={{ display: 'block', height: 300 }}>
                      <span className="qrow">{c.qs.map((qq, qi) => (
                        <span key={qi} className="q hx-grow-y" style={kStyle(ci * 2 + qi)}>{qq.segs.map((sg, si) => (
                          <span key={si} className={sg.cls} style={{ height: sg.h + 'px' }} />
                        ))}</span>
                      ))}</span>
                      {c.showDip && <span className="dipc hx-pop-in" style={{ bottom: c.chipB, ...kStyle(ci + 18) }}>{c.dipLab}</span>}
                      {c.showTip && <span className={c.tipCls} style={{ bottom: c.tipB }}><small>{c.tipSpan}</small>{c.tipVal}{c.dip && <em>{c.dipLong}</em>}</span>}
                    </span>
                    <span className="xl">{c.lab}</span>
                  </button>
                ))}
                <span className="nowl" style={{ left: Math.min(100, ((L.t / 3600 - 5) / 16) * 100) + '%', transition: 'left 1s linear', height: 300 }} />
                <span className="nowc" style={{ left: Math.min(100, ((L.t / 3600 - 5) / 16) * 100) + '%', transition: 'left 1s linear' }}>Now · {clock(L.t)}</span>
              </div>
            </div>
          </div>
        </div>

        <div className="fs" style={{ gridTemplateColumns: 'repeat(6, minmax(0, 1fr))', marginTop: 20 }}>
          <div className="fc"><div className="fl">{hs.kind}</div><div className="fv">{flash(hour, hs.span)}</div></div>
          <div className="fc"><div className="fl">{hs.pLabel}</div><div className="fv">{flash(hour, hs.p + ' kWh')}</div></div>
          <div className="fc"><div className="fl">Forecast</div><div className="fv">{flash(hour, hs.f)}</div></div>
          <div className="fc"><div className="fl">Site load</div><div className="fv">{flash(hour, hs.l + ' kWh')}</div></div>
          <div className="fc"><div className="fl">Battery</div><div className="fv">{flash(hour, hs.b)}</div></div>
          <div className="fc"><div className="fl">Grid</div><div className="fv">{flash(hour, hs.g)}</div></div>
        </div>
        <p className="why"><b>Why:</b> {flash(hour, hs.why)}</p>
        </>}
      </section>

      <section className="card" aria-label="Weather and forecast">
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-start', justifyContent: 'space-between', gap: '12px 24px' }}>
          <div>
            <div className="ct">Weather and forecast</div>
            <div className="cs">Conditions at Westgate Depot and what they mean for output. Updated 13:35.</div>
          </div>
          <span className="mini"><span className="ldot" />No weather alerts this week</span>
        </div>

        {!ready ? <CardSkeleton rows={5} chart={110} /> : <>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '20px 28px', marginTop: 20 }}>
          <div style={{ flex: '1 1 400px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 18 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
              <span style={{ width: 64, height: 64, borderRadius: '50%', background: 'var(--n-f4)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flex: 'none' }}><svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4.2" /><path d="M12 2.8v2.2M12 19v2.2M2.8 12H5M19 12h2.2M5.5 5.5l1.6 1.6M16.9 16.9l1.6 1.6M5.5 18.5l1.6-1.6M16.9 7.1l1.6-1.6" /></svg></span>
              <div>
                <span className="big"><CountUp value={29} /><span className="unit">°C</span></span>
                <div style={{ fontSize: 14.5, color: 'var(--n-4d)', marginTop: 8 }}>Mostly sunny · feels like 31 °C</div>
              </div>
            </div>
            <div className="fs" style={{ gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }}>
              <div className="fc"><div className="fl">Sunlight</div><div className="fv">812 W/m²</div></div>
              <div className="fc"><div className="fl">Cloud cover</div><div className="fv">15%</div></div>
              <div className="fc"><div className="fl">Wind</div><div className="fv">9 km/h NE</div></div>
              <div className="fc" style={{ borderTop: '1px solid var(--n-ec)', borderLeft: 0 }}><div className="fl">Humidity</div><div className="fv">58%</div></div>
              <div className="fc" style={{ borderTop: '1px solid var(--n-ec)' }}><div className="fl">UV index</div><div className="fv">8 · very high</div></div>
              <div className="fc" style={{ borderTop: '1px solid var(--n-ec)' }}><div className="fl">Sunset</div><div className="fv">18:04</div></div>
            </div>
          </div>

          <div style={{ flex: '1.35 1 520px', minWidth: 0, display: 'flex', flexDirection: 'column' }}>
            <div style={{ fontSize: 15 }}>Rest of today</div>
            <div className="cs" style={{ marginTop: 2 }}>Sunlight and expected output per hour</div>
            <div className="fs" style={{ gridTemplateColumns: 'repeat(5, minmax(0, 1fr))', marginTop: 12, flex: 1 }}>
              {WHOURS.map((w, wi) => (
                <div className="wcell hx-pop-in" key={w.t} style={kStyle(wi * 3)}>
                  <span className="wt">{w.t}</span>
                  <WeatherIcon kind={w.k} />
                  <span className="wv">{w.temp} °C</span>
                  <span className="ws">{w.sun} W/m²</span>
                  <span className="ws" style={{ color: 'var(--n-0a)' }}>{w.kwh} kWh</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div style={{ marginTop: 26 }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', gap: '8px 16px' }}>
            <div><div style={{ fontSize: 15 }}>Next 7 days</div><div className="cs" style={{ marginTop: 2 }}>Expected output from the weather outlook. Pick a day for its detail.</div></div>
            <span style={{ fontSize: 14, color: 'var(--n-4d)' }}>4,424 kWh expected this week</span>
          </div>
          <div style={{ overflowX: 'auto', marginTop: 12 }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(112px, 1fr))', gap: 10, minWidth: 840 }} onKeyDown={(e) => arrowNav(e, 'button.wday')}>
              {wDays.map((d, di) => (
                <Tip key={d.date} block content={d.tip}>
                  <button className={d.cls} onClick={d.pick} aria-pressed={d.sel} aria-label={d.aria} style={{ width: '100%', height: '100%' }}>
                    <span className="dn">{d.day}<span>{d.date}</span></span>
                    <WeatherIcon kind={d.k} />
                    <span className="hl">{d.hi}° <span>/ {d.lo}°</span></span>
                    <span className="wtrk"><span className="hx-grow-x" style={{ width: d.w, ...kStyle(di) }} /></span>
                    <span className="kwh">{d.kwh} kWh</span>
                  </button>
                </Tip>
              ))}
            </div>
          </div>
          <div className="fs" style={{ gridTemplateColumns: 'repeat(6, minmax(0, 1fr))', marginTop: 16 }}>
            <div className="fc"><div className="fl">Day</div><div className="fv">{flash(wday, wd.full)}</div></div>
            <div className="fc"><div className="fl">Conditions</div><div className="fv">{flash(wday, wd.cond)}</div></div>
            <div className="fc"><div className="fl">Cloud cover</div><div className="fv">{flash(wday, wd.cloud + '%')}</div></div>
            <div className="fc"><div className="fl">Chance of rain</div><div className="fv">{flash(wday, wd.rain + '%')}</div></div>
            <div className="fc"><div className="fl">Wind</div><div className="fv">{flash(wday, wd.wind)}</div></div>
            <div className="fc"><div className="fl">Expected output</div><div className="fv">{flash(wday, wd.kwh + ' kWh')}</div></div>
          </div>
          <p className="why"><b>Why:</b> {flash(wday, wd.why)}</p>
        </div>
        </>}
      </section>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, alignItems: 'stretch' }}>
        <section className="card" aria-label="Yield by month" style={{ flex: '1.45 1 560px', display: 'flex', flexDirection: 'column' }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 }}>
            <div>
              <div className="ct">Yield by month</div>
              <div className="cs">Pick a month for its split. Hatched: forecast for the rest of December.</div>
            </div>
            <span className="mini">2026</span>
          </div>
          {!ready ? <CardSkeleton rows={3} chart={240} /> : <>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginTop: 18, flexWrap: 'wrap' }}>
            <span className="big"><CountUp value={178.6} decimals={1} /><span className="unit">MWh</span></span>
            <span className="mini">1,488 kWh per kWp this year</span>
          </div>
          <div className="fs" style={{ gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', marginTop: 20 }}>
            <div className="fc"><div className="fl">Month</div><div className="fv">{flash(month, ms.name)}</div></div>
            <div className="fc"><div className="fl">Produced</div><div className="fv">{flash(month, ms.total + ' MWh')}</div></div>
            <div className="fc"><div className="fl">Used on site</div><div className="fv">{flash(month, ms.used)}</div></div>
            <div className="fc"><div className="fl">Saved</div><div className="fv">{flash(month, ms.saved)}</div></div>
          </div>
          <div style={{ overflowX: 'auto', marginTop: 20 }}>
            <div style={{ display: 'flex', gap: 12, minWidth: 520 }}>
              <div style={{ position: 'relative', width: 52, flex: 'none', height: 272 }}>
                <span className="yl" style={{ bottom: 0 }}>0</span>
                <span className="yl" style={{ bottom: 50 }}>5</span>
                <span className="yl" style={{ bottom: 100 }}>10</span>
                <span className="yl" style={{ bottom: 150 }}>15</span>
                <span className="yl" style={{ bottom: 200 }}>20</span>
                <span className="yl" style={{ bottom: 232, color: 'var(--n-8a)' }}>MWh</span>
              </div>
              <div style={{ position: 'relative', flex: 1, minWidth: 0 }}>
                <div style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 272, pointerEvents: 'none' }}>
                  <span className="gl" style={{ bottom: 0 }} /><span className="gl" style={{ bottom: 50 }} /><span className="gl" style={{ bottom: 100 }} /><span className="gl" style={{ bottom: 150 }} /><span className="gl" style={{ bottom: 200 }} />
                </div>
                <div style={{ position: 'relative', display: 'flex' }} onKeyDown={(e) => arrowNav(e, 'button.col')}>
                  {mcols.map((m, mi) => (
                    <button key={m.lab} className={m.cls} onClick={m.pick} aria-pressed={m.sel} aria-label={m.aria}
                      onMouseEnter={() => setHovM(mi)} onMouseLeave={() => setHovM(null)} onFocus={() => setHovM(mi)} onBlur={() => setHovM(null)}>
                      <span className="plot" style={{ display: 'block', height: 272 }}>
                        <span className="mstack hx-grow-y" style={kStyle(mi)}>{m.blocks.map((b, bi) => (
                          <span key={bi} className={b.cls} style={{ height: b.h + 'px' }} />
                        ))}</span>
                        {m.showTip && <span className={m.tipCls} style={{ bottom: m.tipB }}>{m.tip}<small>{m.tipSub}</small></span>}
                      </span>
                      <span className="xl">{m.lab}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px 18px', marginTop: 16, paddingLeft: 64 }}>
            <span className="lg"><span className="sw" style={{ background: 'var(--n-e6)' }} />Used on site</span>
            <span className="lg"><span className="sw" style={{ background: 'var(--n-f0)', boxShadow: 'inset 0 0 0 1px var(--n-e2)' }} />Exported</span>
            <span className="lg"><span className="sw mh" style={{ boxShadow: 'inset 0 0 0 1px var(--n-e2)' }} />Forecast</span>
            <span className="lg"><span className="sw" style={{ background: 'var(--n-0a)' }} />Selected month</span>
          </div>
          </>}
        </section>

        <section className="card" aria-label="Where today's energy went" style={{ flex: '1 1 380px', display: 'flex', flexDirection: 'column' }}>
          <div className="ct">Where today’s energy went</div>
          <div className="cs">00:00 to {clock(L.t)}</div>
          {!ready ? sk : <>
          {(() => {
            const T = L.today
            const made = T.solar, used = T.selfUsed + T.discharged + T.import
            const pct = (x: number, of: number) => Math.round((x / of) * 100) + '%'
            const row = (c: string, label: string, v: number, of: number) => (
              <div className="lrow"><span className="sw" style={{ background: c }} /><span>{label}</span><span className="v tnum">{Math.round(v)} kWh</span><span className="p tnum">{pct(v, of)}</span></div>
            )
            return <>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginTop: 18, flexWrap: 'wrap' }}>
            <span className="big"><CountUp value={((T.selfUsed + T.discharged) / used) * 100} /><span className="unit">%</span></span>
            <span style={{ fontSize: 14.5, color: 'var(--n-4d)', maxWidth: 220, lineHeight: 1.4 }}>of site load met by solar and battery</span>
          </div>

          <div style={{ marginTop: 28 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14.5, marginBottom: 10 }}><span>Solar produced</span><span className="tnum" style={{ color: 'var(--n-4d)' }}>{Math.round(made)} kWh</span></div>
            <div className="sbar" role="img" aria-label={`Solar went ${pct(T.selfUsed, made)} to the site, ${pct(T.charged, made)} to the battery, ${pct(T.export, made)} to the grid`}>
              <span className="sseg hx-grow-x" style={{ flex: `${T.selfUsed} 1 0`, background: 'var(--n-0a)', transition: 'flex-grow .8s var(--hx-ease)', ...kStyle(0) }} />
              <span className="sseg hx-grow-x" style={{ flex: `${T.charged} 1 0`, background: '#1FE88A', transition: 'flex-grow .8s var(--hx-ease)', ...kStyle(1) }} />
              <span className="sseg hx-grow-x" style={{ flex: `${T.export} 1 0`, background: 'var(--n-c9)', transition: 'flex-grow .8s var(--hx-ease)', ...kStyle(2) }} />
            </div>
            <div style={{ marginTop: 8 }}>
              {row('var(--n-0a)', 'To the site', T.selfUsed, made)}
              {row('#1FE88A', 'Into the battery', T.charged, made)}
              {row('var(--n-c9)', 'Exported', T.export, made)}
            </div>
          </div>

          <div style={{ marginTop: 24 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14.5, marginBottom: 10 }}><span>Site used</span><span className="tnum" style={{ color: 'var(--n-4d)' }}>{Math.round(used)} kWh</span></div>
            <div className="sbar" role="img" aria-label={`Site load came ${pct(T.selfUsed, used)} from solar, ${pct(T.discharged, used)} from the battery, ${pct(T.import, used)} from the grid`}>
              <span className="sseg hx-grow-x" style={{ flex: `${T.selfUsed} 1 0`, background: 'var(--n-0a)', transition: 'flex-grow .8s var(--hx-ease)', ...kStyle(3) }} />
              <span className="sseg hx-grow-x" style={{ flex: `${T.discharged} 1 0`, background: '#1FE88A', transition: 'flex-grow .8s var(--hx-ease)', ...kStyle(4) }} />
              <span className="sseg hx-grow-x" style={{ flex: `${T.import} 1 0`, background: 'var(--n-c9)', transition: 'flex-grow .8s var(--hx-ease)', ...kStyle(5) }} />
            </div>
            <div style={{ marginTop: 8 }}>
              {row('var(--n-0a)', 'From solar', T.selfUsed, used)}
              {row('#1FE88A', 'From the battery', T.discharged, used)}
              {row('var(--n-c9)', 'From the grid', T.import, used)}
            </div>
          </div>
            </>
          })()}
          <p className="why" style={{ marginTop: 'auto', paddingTop: 20 }}><b>Why:</b> the battery hit its 20% floor at 01:00, so the grid carried the site until solar took over at 09:20.</p>
          </>}
        </section>
      </div>

      <section className="card" id="strings" aria-label="Strings">
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-start', justifyContent: 'space-between', gap: '12px 24px' }}>
          <div>
            <div className="ct">Strings</div>
            <div className="cs">12 strings · 4 inverters · 300 panels. Output is compared with what each string should make in this light. Updated {clock(L.t, true)}.</div>
          </div>
        </div>
        {!ready ? <CardSkeleton rows={6} /> : <>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '12px 16px', marginTop: 18 }}>
          <Seg label="Filter strings" options={TAB_OPTS} value={tab} onChange={setTab} />
          <div style={{ flex: 1 }} />
          <label className="srch" style={{ width: 360, maxWidth: '100%' }}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" style={{ stroke: 'var(--n-5c)' }} strokeWidth="1.6" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5" /><path d="M20 20l-4.2-4.2" /></svg>
            <input ref={search} type="search" placeholder="Find a string, inverter or roof" aria-label="Find a string" value={q} onChange={(e) => setQ(e.target.value)} />
          </label>
        </div>
        <div style={{ overflowX: 'auto', marginTop: 12 }}>
          <table className="t" style={{ minWidth: 960 }}>
            <thead>
              <tr>
                <th scope="col" style={{ width: '15%' }} aria-sort={sort?.key === 'id' ? (sort.dir === 1 ? 'ascending' : 'descending') : undefined}>{sortHead('id', 'String')}</th>
                <th scope="col" style={{ width: '15%' }} aria-sort={sort?.key === 'now' ? (sort.dir === 1 ? 'ascending' : 'descending') : undefined}>{sortHead('now', 'Output now')}</th>
                <th scope="col" style={{ width: '11%' }} aria-sort={sort?.key === 'vs' ? (sort.dir === 1 ? 'ascending' : 'descending') : undefined}>{sortHead('vs', 'vs expected')}</th>
                <th scope="col" style={{ width: '9%' }} aria-sort={sort?.key === 'today' ? (sort.dir === 1 ? 'ascending' : 'descending') : undefined}>{sortHead('today', 'Today')}</th>
                <th scope="col" style={{ width: '10%' }}>Module temp</th>
                <th scope="col" style={{ width: '11%' }} aria-sort={sort?.key === 'days' ? (sort.dir === 1 ? 'ascending' : 'descending') : undefined}>{sortHead('days', 'Last cleaned')}</th>
                <th scope="col" style={{ width: '15%' }}>Status</th>
                <th scope="col" style={{ width: '14%' }}><span style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)' }}>Action</span></th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, ri) => (
                <tr key={r.id}>
                  <th scope="row" style={{ textAlign: 'left', fontWeight: 400 }}><div style={{ fontSize: 15, color: 'var(--n-0a)', fontWeight: 500 }}>{r.id}</div><div className="sub2">{r.where}</div></th>
                  <td><div style={{ display: 'flex', alignItems: 'center', gap: 12 }}><span style={{ width: 52 }}>{r.now} kW</span><span className="trk"><span className="hx-grow-x" style={{ width: r.w, background: r.barColor, ...kStyle(ri) }} /></span></div></td>
                  <td>{r.bad && <Tip content={r.vsTip}><span className="chip cp">{r.vs}</span></Tip>}{r.ok && <Tip content={r.vsTip}><span style={{ color: 'var(--n-6b)' }}>{r.vs}</span></Tip>}</td>
                  <td>{r.today} kWh</td>
                  <td>{r.temp} °C</td>
                  <td style={{ color: r.cleanColor }}>{r.cleaned}</td>
                  <td><span className={r.stCls}>{r.ok && <span className="ldot" />}{r.status}</span></td>
                  <td style={{ textAlign: 'right', paddingRight: 0, overflow: 'visible' }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 2, justifyContent: 'flex-end' }}>
                      {r.canBook && <button className="pg" disabled={bookPending} onClick={() => { void bookStrings([r.id]) }} aria-label={'Book cleaning for ' + r.id}>{r.busy ? <><Loader2 size={14} className="hx-spin" />Booking…</> : 'Book cleaning'}</button>}
                      {r.isBooked && <button className="lnk" onClick={() => cancelStrings([r.id])} aria-label={'Cancel cleaning for ' + r.id}>Undo</button>}
                      <Menu label={'Actions for ' + r.id} items={[
                        { label: 'Open string detail', icon: <ExternalLink size={16} />, onSelect: () => { void navigate('/strings?s=' + r.id, { viewTransition: true }) } },
                        { label: 'Copy string ID', icon: <Copy size={16} />, onSelect: () => { void navigator.clipboard?.writeText(r.id); toast({ title: r.id + ' copied', sub: r.where, tone: 'success' }) } },
                        ...(r.bad ? ['sep' as const, r.isBooked
                          ? { label: 'Cancel cleaning', icon: <X size={16} />, danger: true, onSelect: () => cancelStrings([r.id]) }
                          : { label: 'Book cleaning for ' + CLEANING_DAY, icon: <CalendarCheck size={16} />, disabled: bookPending, onSelect: () => { void bookStrings([r.id]) } }] : []),
                      ]} />
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {empty && (
            <Empty icon={<SearchX size={22} />} title={query ? 'No strings match “' + q.trim() + '”' : 'No strings in this view'}
              body="Try a different string, inverter or roof name, or clear the filters."
              action={<button className="btn2" onClick={clearFilters}>Clear filters</button>} />
          )}
        </div>
        </>}
      </section>
    </>
  )
}
