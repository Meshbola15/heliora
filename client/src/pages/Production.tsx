import { useState, type CSSProperties } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowDown, ArrowUp, CalendarClock, Download, LayoutGrid, Loader2, SearchX } from 'lucide-react'
import './Production.css'
import { CardSkeleton, Empty, Sk } from '../ui/Layout'
import CountUp from '../ui/CountUp'
import Seg from '../ui/Seg'
import Menu from '../ui/Menu'
import type { MenuEntry } from '../ui/Menu'
import { usePageReady, usePending, failOnce } from '../ui/hooks'
import { CLEANING_DAY, SOILED, useApp } from '../state/context'
import { CONTRACTOR } from '../data/org'
import { useMe } from '../state/auth'
import { useLive } from '../state/live'
import { clock, INVERTERS, STRING_IDS } from '../data/telemetry'

type DayRow = [number, number, number, string, string, string, string]
type MonthRow = [string, string, number, number, number, number, number]
type Blk = { cls: string; h: number }
type Period = 'day' | 'month'

const DAYS: DayRow[] = [
  [1, 598, 628, '89.1 kW', '8.9 h', 'Clear', 'Clear all day; output within 5% of forecast.'],
  [2, 612, 631, '90.4 kW', '9.1 h', 'Clear', 'Clear all day; output within 3% of forecast.'],
  [3, 571, 626, '86.0 kW', '8.3 h', 'Light haze', 'Haze trimmed the midday peak; 9% under forecast.'],
  [4, 488, 628, '71.2 kW', '6.4 h', 'Afternoon cloud', 'Cloud from 13:00 cut the afternoon peak. All strings dropped together, so this was weather.'],
  [5, 604, 630, '89.7 kW', '8.9 h', 'Clear', 'Clear all day; output within 4% of forecast.'],
  [6, 621, 634, '90.8 kW', '9.2 h', 'Clear', 'Best day of the month so far, 2% under forecast.'],
  [7, 590, 632, '88.5 kW', '8.7 h', 'Clear', 'Clear; S-07 and S-08 were already 18% behind the other strings.'],
  [8, 455, 633, '64.3 kW', '5.9 h', 'Rain until 11:00', 'Rain until 11:00 kept the morning flat; the afternoon ran close to forecast.'],
  [9, 566, 635, '87.2 kW', '8.2 h', 'Light haze', 'Haze through the morning; 11% under forecast.'],
  [10, 603, 636, '89.9 kW', '8.9 h', 'Clear', 'Clear; 5% under forecast, mostly from the two soiled strings.'],
  [11, 584, 637, '88.8 kW', '8.6 h', 'Clear', 'Clear; 8% under forecast. Soiling on S-07 and S-08 is now the biggest gap.'],
  [12, 364, 638, '90.2 kW', '5.1 h so far', 'Cloud 10:05–11:50', 'In progress. A cloud band cut the late morning; about 587 kWh expected by sunset.'],
]
const FUTURE = [631, 634, 630, 633, 635, 629, 632, 636, 630, 633, 634, 628, 632, 635, 631, 630, 633, 629, 633]
const REST = 223
const WD = ['Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun', 'Mon']
const MONTHS: MonthRow[] = [
  ['Jan', 'January', 18.4, 16.7, 1.7, 3626, 82], ['Feb', 'February', 17.6, 16.2, 1.4, 3500, 82],
  ['Mar', 'March', 18.9, 17.2, 1.7, 3731, 83], ['Apr', 'April', 17.2, 16.0, 1.2, 3444, 82],
  ['May', 'May', 15.6, 14.8, 0.8, 3164, 81], ['Jun', 'June', 13.1, 12.6, 0.5, 2681, 80],
  ['Jul', 'July', 12.2, 11.8, 0.4, 2506, 80], ['Aug', 'August', 12.6, 12.1, 0.5, 2576, 80],
  ['Sep', 'September', 13.4, 12.7, 0.7, 2716, 81], ['Oct', 'October', 15.8, 14.7, 1.1, 3164, 82],
  ['Nov', 'November', 17.1, 15.7, 1.4, 3395, 82], ['Dec', 'December', 6.7, 6.5, 0.2, 1379, 80],
]
const DEC_FORECAST = 18.9
const KPX = 240 / 700

function money(n: number): string { return '$' + n.toLocaleString('en-US') }
function segsFor(H: number, cls: string): Blk[] {
  const n = Math.max(2, Math.round((H + 4) / 58))
  const ph = Number(((H - 4 * (n - 1)) / n).toFixed(1))
  const out: Blk[] = []
  for (let k = 0; k < n; k++) out.push({ cls, h: ph })
  return out
}

type DCol = {
  cls: string; sel: boolean; lab: string; segs: Blk[]; dip: boolean; showDip: boolean
  dipLab: string; dipLong: string; chipB: number; tipB: number; tipSpan: string; tipVal: string
  tipCls: string; aria: string
}
type MCol = {
  cls: string; sel: boolean; lab: string; blocks: Blk[]; tipB: number; tipCls: string
  tip: string; tipSub: string; aria: string
}

const INVERTER_TH: React.CSSProperties = { fontWeight: 500, color: 'var(--n-0a)', fontSize: 15 }
const FOOT_TD: React.CSSProperties = { fontWeight: 500, height: 56 }

const k = (n: number) => ({ '--k': n }) as CSSProperties

type Inv = { id: string; sub: string; first: string; now: number; today: number; dec: number; pr: number }
const INVS: Inv[] = [
  { id: 'INV-A', sub: 'S-01 – S-03 · South', first: 'S-01', now: 22.5, today: 94.5, dec: 1729, pr: 83 },
  { id: 'INV-B', sub: 'S-04 – S-06 · South, West', first: 'S-04', now: 22.4, today: 94.4, dec: 1727, pr: 83 },
  { id: 'INV-C', sub: 'S-07 – S-09 · Annex, East', first: 'S-07', now: 19.0, today: 79.7, dec: 1465, pr: 71 },
  { id: 'INV-D', sub: 'S-10 – S-12 · West', first: 'S-10', now: 22.5, today: 95.4, dec: 1735, pr: 83 },
]
type SortKey = 'id' | 'now' | 'today' | 'dec' | 'pr'
const COLS: { key: SortKey; label: string; w: string }[] = [
  { key: 'id', label: 'Inverter', w: '22%' },
  { key: 'now', label: 'Output now', w: '13%' },
  { key: 'today', label: 'Today', w: '13%' },
  { key: 'dec', label: 'December', w: '14%' },
  { key: 'pr', label: 'PR', w: '7%' },
]

type Loss = { id: string; label: string; v: number; w: string; color: string; red?: boolean; why: string }
const LOSSES: Loss[] = [
  { id: 'weather', label: 'Weather', v: 1140, w: '100%', color: 'var(--n-bd)', why: 'cloud and rain on 4, 8, 9 and 12 Dec held irradiance below the clear-sky reference. Every string drops together, so there is nothing to fix.' },
  { id: 'heat', label: 'Heat', v: 420, w: '37%', color: 'var(--n-bd)', why: 'panel output falls as cell temperature rises on warm afternoons. It is a property of the modules, not a fault, and cannot be acted on.' },
  { id: 'soiling', label: 'Soiling, 2 strings', v: 310, w: '27%', color: '#E5484D', red: true, why: 'soiling is the only loss here you can act on. Cleaning S-07 and S-08 should win back about 26 kWh a day.' },
  { id: 'inverters', label: 'Inverters, cabling', v: 190, w: '17%', color: 'var(--n-bd)', why: 'conversion and DC cable losses across the four 30 kW inverters. They sit within the normal range and need no action.' },
  { id: 'curtail', label: 'Curtailment', v: 0, w: '0%', color: 'var(--n-bd)', why: 'the grid connection never capped export this month, so no output was held back.' },
]
const LOSS_TOTAL = 2060

export default function Production() {
  const ME = useMe()
  const ready = usePageReady('production')
  const L = useLive()
  // Each inverter is the sum of its three strings, so these always agree with the Strings page.
  const invs: Inv[] = INVS.map((v) => {
    const idx = INVERTERS[v.id as keyof typeof INVERTERS]
    const now = idx.reduce<number>((a, i) => a + L.strings[STRING_IDS[i]].now, 0)
    const today = idx.reduce<number>((a, i) => a + L.strings[STRING_IDS[i]].today, 0)
    return { ...v, now: Math.round(now * 10) / 10, dec: Math.round(v.dec + (today - v.today)), today: Math.round(today * 10) / 10 }
  })
  const navigate = useNavigate()
  const { booked, book, unbook, toast } = useApp()
  const [period, setPeriod] = useState<Period>('day')
  const [day, setDay] = useState(11)
  const [month, setMonth] = useState(11)
  const [hov, setHov] = useState<number | null>(null)
  const [sort, setSort] = useState<{ key: SortKey; dir: 'asc' | 'desc' } | null>(null)
  const [cause, setCause] = useState('soiling')
  const [scheduled, setScheduled] = useState<Record<string, true>>({})
  const [exportingId, setExportingId] = useState<string | null>(null)
  const [exporting, runExport] = usePending()
  const [booking, runBook] = usePending()

  const isDay = period === 'day'
  const cleaned = SOILED.every((s) => booked[s])

  const bookCleaning = () => {
    runBook({ fail: failOnce('clearfield-schedule') }).then(() => {
      book([...SOILED])
      toast({ title: 'Cleaning booked for S-07 and S-08', sub: CLEANING_DAY + ' · ' + CONTRACTOR.company, tone: 'success', action: { label: 'Undo', run: () => unbook([...SOILED]) } })
    }).catch(() => {
      toast({ title: "Clearfield's scheduling system didn't respond", sub: 'Nothing was booked.', tone: 'error', action: { label: 'Try again', run: bookCleaning } })
    })
  }

  const exportLog = (id: string) => {
    const name = 'Northvale-WGD-' + id + '-log-2026-12.csv'
    setExportingId(id)
    runExport({ ms: 1100 }).then(() => {
      setExportingId(null)
      toast({ title: 'Log exported', sub: name, tone: 'success' })
    })
  }

  const schedule = (id: string) => {
    setScheduled((s) => ({ ...s, [id]: true }))
    toast({
      title: 'Inspection scheduled for ' + id, sub: 'Tue 15 Dec · ' + CONTRACTOR.tech + ', ' + CONTRACTOR.company, tone: 'success',
      action: { label: 'Undo', run: () => setScheduled((s) => { const n = { ...s }; delete n[id]; return n }) },
    })
  }
  const cancelInspection = (id: string) => {
    setScheduled((s) => { const n = { ...s }; delete n[id]; return n })
    toast({ title: 'Inspection cancelled for ' + id, tone: 'info' })
  }

  const dcols: DCol[] = []
  for (let i = 0; i < 31; i++) {
    const d = i + 1
    const sel = day === i
    const cls = sel ? 'qs k' : 'qs g'
    let segs: Blk[]
    let top: number
    let dip = false
    let dipPct = 0
    let val: string
    let span: string
    const wd = WD[i % 7]
    if (i < 12) {
      const o = DAYS[i]
      const H = Math.round(o[1] * KPX)
      dip = i < 11 && o[1] / o[2] < 0.8
      dipPct = Math.round((1 - o[1] / o[2]) * 100)
      if (i === 11) {
        const H2 = Math.round(REST * KPX) - 4
        segs = [{ cls, h: H }].concat(segsFor(H2, cls))
        top = H + 4 + H2
        val = o[1] + ' kWh'
        span = wd + ' ' + d + ' Dec · so far'
      } else {
        segs = [{ cls, h: H }]
        top = H
        val = o[1] + ' kWh'
        span = wd + ' ' + d + ' Dec'
      }
    } else {
      const f = FUTURE[i - 12]
      const HF = Math.round(f * KPX)
      segs = segsFor(HF, cls)
      top = HF
      val = f + ' kWh'
      span = wd + ' ' + d + ' Dec · forecast'
    }
    dcols.push({
      cls: sel ? 'col on' : 'col', sel, lab: String(d), segs,
      dip, showDip: dip, dipLab: '−' + dipPct + '%', dipLong: dipPct + '% below forecast',
      chipB: top + 10, tipB: Math.max(top - 64, 16),
      tipSpan: span, tipVal: val, tipCls: i >= 26 ? 'tip2 l' : 'tip2 r',
      aria: span + ', ' + val + (dip ? ', ' + dipPct + ' percent below forecast' : ''),
    })
  }

  const mcols: MCol[] = MONTHS.map((m, i) => {
    const sel = month === i
    const isDec = i === 11
    const showEx = m[4] >= 0.5
    const blocks: Blk[] = [{ cls: 'mb ' + (sel ? 'mk' : 'mg'), h: Math.round((showEx ? m[3] : m[2]) * 12) }]
    if (showEx) blocks.push({ cls: 'mb mg2', h: Math.max(10, Math.round(m[4] * 12) - 4) })
    if (isDec) blocks.push({ cls: 'mb ' + (sel ? 'mhk' : 'mh'), h: Math.round((DEC_FORECAST - m[2]) * 12) - 4 })
    let top = 0
    blocks.forEach((bk, kk) => { top += bk.h + (kk ? 4 : 0) })
    return {
      cls: sel ? 'col on' : 'col', sel, lab: m[0], blocks,
      tipB: top + 10, tipCls: i >= 10 ? 'tip tr' : 'tip', tip: m[2] + ' MWh',
      tipSub: isDec ? 'so far' : 'in ' + m[0],
      aria: m[1] + (isDec ? ', 12 days so far' : '') + ', ' + m[2] + ' megawatt hours produced',
    }
  })

  let facts: { l: string; v: string }[]
  let why: string
  if (isDay) {
    const di = day
    const dd = di + 1
    const wdn = WD[di % 7]
    if (di < 12) {
      const o = DAYS[di]
      facts = [
        { l: di === 11 ? 'Day · today' : 'Day', v: wdn + ' ' + dd + ' Dec' },
        { l: di === 11 ? 'Produced so far' : 'Produced', v: o[1] + ' kWh' },
        { l: 'Forecast', v: o[2] + ' kWh' },
        { l: 'Peak power', v: o[3] },
        { l: 'Sun hours', v: o[4] },
        { l: 'Weather', v: o[5] },
      ]
      why = o[6]
    } else {
      const f = FUTURE[di - 12]
      facts = [
        { l: 'Day · forecast', v: wdn + ' ' + dd + ' Dec' },
        { l: 'Expected output', v: f + ' kWh' },
        { l: 'Forecast', v: f + ' kWh' },
        { l: 'Peak power', v: '—' },
        { l: 'Sun hours', v: '—' },
        { l: 'Weather', v: 'Forecast: clear' },
      ]
      why = 'Forecast from the 14-day weather outlook and the last 30 days of output. It assumes S-07 and S-08 stay as they are.'
    }
  } else {
    const m = MONTHS[month]
    facts = [
      { l: month === 11 ? 'Month · so far' : 'Month', v: month === 11 ? 'Dec · 12 days' : m[1] },
      { l: 'Produced', v: m[2] + ' MWh' },
      { l: 'Used on site', v: m[3] + ' MWh' },
      { l: 'Exported', v: m[4] + ' MWh' },
      { l: 'Saved', v: money(m[5]) },
      { l: 'Performance ratio', v: m[6] + '%' },
    ]
    why = month === 11
      ? 'Twelve days in, with 18.9 MWh forecast for the month. The ratio is down from 82% in November because of soiling on S-07 and S-08.'
      : (m[6] >= 82 ? 'A strong month: long days and little cloud.' : 'Shorter, cloudier days. The ratio dips with heat and rain, not with equipment.')
  }

  const periods: { value: Period; label: string }[] = [
    { value: 'day', label: 'Days · December' },
    { value: 'month', label: 'Months · 2026' },
  ]
  const chartTitle = isDay ? 'Yield by day' : 'Yield by month'
  const chartSub = isDay ? 'December. Pick a day for its weather and peak.' : '2026. Hatched: forecast for the rest of December.'
  const shown = hov ?? (isDay ? day : month)
  const colEvents = (i: number) => ({
    onMouseEnter: () => setHov(i), onMouseLeave: () => setHov(null),
    onFocus: () => setHov(i), onBlur: () => setHov(null),
  })

  const rows = invs.slice()
  if (sort) {
    const { key, dir } = sort
    rows.sort((a, b) => {
      const r = key === 'id' ? a.id.localeCompare(b.id) : a[key] - b[key]
      return dir === 'asc' ? r : -r
    })
  }
  const toggleSort = (key: SortKey) => setSort((s) => (s && s.key === key ? { key, dir: s.dir === 'asc' ? 'desc' : 'asc' } : { key, dir: key === 'id' ? 'asc' : 'desc' }))

  const loss = LOSSES.find((l) => l.id === cause) ?? LOSSES[2]
  const sk = <div style={{ marginTop: 'auto', paddingTop: 18 }}><Sk w={110} h={36} /><Sk w="70%" h={14} style={{ marginTop: 14 }} /></div>

  return (
    <>
      <div className="ph">
        <div><div className="d">Saturday, 12 December 2026</div><h1>Production</h1></div>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 10, height: 46, padding: '0 20px 0 16px', borderRadius: 23, background: 'var(--n-ff)', fontSize: 15.5, whiteSpace: 'nowrap' }}><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z" /><circle cx="12" cy="10" r="2.3" /></svg>Westgate Depot · 120 kWp</span>
      </div>

      <div className="hrow">
        <section className="card stat" aria-label="December so far">
          <span className="ct">December so far</span>
          <span className="cs">1–12 Dec, today until {clock(L.t)}</span>
          {!ready ? sk : (
          <div style={{ marginTop: 'auto', paddingTop: 18 }}>
            <span className="big"><CountUp value={6.7 + (L.today.solar - 364) / 1000} decimals={2} /><span className="unit">MWh</span></span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 12, flexWrap: 'wrap' }}><span className="ddn"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 8l5.5 6 3.5-3.5L19 16M19 16h-4.5M19 16v-4.5" /></svg></span><span className="pct">−8%</span><span style={{ fontSize: 14.5, color: 'var(--n-6b)' }}>vs 7.3 MWh forecast</span></div>
          </div>
          )}
        </section>
        <section className="card stat" aria-label="Performance ratio">
          <span className="ct">Performance ratio</span>
          <span className="cs">December, all strings</span>
          {!ready ? sk : (
          <div style={{ marginTop: 'auto', paddingTop: 18 }}>
            <span className="big"><CountUp value={80} /><span className="unit">%</span></span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 12, flexWrap: 'wrap' }}><span className="dup"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg></span><span style={{ fontSize: 14.5, color: 'var(--n-6b)' }}>On target · 83% without INV-C</span></div>
          </div>
          )}
        </section>
        <section className="card stat" aria-label="Peak power today">
          <span className="ct">Peak power today</span>
          <span className="cs">Highest 1-minute reading</span>
          {!ready ? sk : (
          <div style={{ marginTop: 'auto', paddingTop: 18 }}>
            <span className="big"><CountUp value={Math.max(90.2, L.solar)} decimals={1} /><span className="unit">kW</span></span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 12, flexWrap: 'wrap' }}><span className="mini">12:24</span><span style={{ fontSize: 14.5, color: 'var(--n-6b)' }}>75% of 120 kWp</span></div>
          </div>
          )}
        </section>
        <section className="card stat" aria-label="Specific yield 2026">
          <span className="ct">Specific yield</span>
          <span className="cs">2026 so far, per kWp installed</span>
          {!ready ? sk : (
          <div style={{ marginTop: 'auto', paddingTop: 18 }}>
            <span className="big"><CountUp value={1488} /><span className="unit">kWh/kWp</span></span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 12, flexWrap: 'wrap' }}><span className="dup"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 16l5.5-6 3.5 3.5L19 8M19 8h-4.5M19 8v4.5" /></svg></span><span className="pct">+4%</span><span style={{ fontSize: 14.5, color: 'var(--n-6b)' }}>vs 1,431 in 2025</span></div>
          </div>
          )}
        </section>
      </div>

      <section className="card" aria-label={chartTitle}>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-start', justifyContent: 'space-between', gap: '12px 24px' }}>
          <div>
            <div className="ct">{chartTitle}</div>
            <div className="cs">{chartSub}</div>
          </div>
          <Seg options={periods} value={period} onChange={(p) => { setPeriod(p); setHov(null) }} label="Period" />
        </div>

        {!ready ? <CardSkeleton rows={2} chart={300} /> : (
        <>
        <div key={period} className="pr-fade">
        {isDay && (
          <>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px 18px', marginTop: 14 }}>
              <span className="lg"><span style={{ width: 10, height: 16, borderRadius: 5, background: 'var(--n-e5)' }} />Produced</span>
              <span className="lg"><span style={{ display: 'inline-flex', flexDirection: 'column', gap: 3 }}><span style={{ width: 10, height: 6, borderRadius: 3, background: 'var(--n-bd)' }} /><span style={{ width: 10, height: 6, borderRadius: 3, background: 'var(--n-bd)' }} /></span>Forecast</span>
              <span className="lg"><span style={{ width: 10, height: 16, borderRadius: 5, background: 'var(--n-0a)' }} />Selected day</span>
              <span className="lg"><span className="dipc" style={{ position: 'static', transform: 'none', height: 20, fontSize: 12, padding: '0 6px' }}>−22%</span>Below forecast</span>
            </div>
            <div style={{ overflowX: 'auto', marginTop: 10 }}>
              <div style={{ display: 'flex', gap: 12, minWidth: 900 }}>
                <div style={{ position: 'relative', width: 52, flex: 'none', height: 300 }}>
                  <span className="yl" style={{ bottom: 0 }}>0</span>
                  <span className="yl" style={{ bottom: 60 }}>175</span>
                  <span className="yl" style={{ bottom: 120 }}>350</span>
                  <span className="yl" style={{ bottom: 180 }}>525</span>
                  <span className="yl" style={{ bottom: 240 }}>700</span>
                  <span className="yl" style={{ bottom: 280, color: 'var(--n-8a)' }}>kWh</span>
                </div>
                <div style={{ position: 'relative', flex: 1, minWidth: 0 }}>
                  <div style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 300, pointerEvents: 'none' }}>
                    <span className="gl" style={{ bottom: 0 }} /><span className="gl" style={{ bottom: 60 }} /><span className="gl" style={{ bottom: 120 }} /><span className="gl" style={{ bottom: 180 }} /><span className="gl" style={{ bottom: 240 }} />
                  </div>
                  <div style={{ position: 'relative', display: 'flex' }}>
                    {dcols.map((c, i) => (
                      <button key={c.lab} className={c.cls} onClick={() => setDay(i)} aria-pressed={c.sel} aria-label={c.aria} {...colEvents(i)}>
                        <span className="plot" style={{ display: 'block', height: 300 }}>
                          <span className="qrow" style={{ justifyContent: 'center', padding: 0 }}><span className="q w10 hx-grow-y" style={k(i)}>{c.segs.map((sg, kk) => (<span key={kk} className={sg.cls} style={{ height: sg.h + 'px' }} />))}</span></span>
                          {c.showDip && shown !== i && <span className="dipc hx-pop-in" style={{ bottom: c.chipB, ...k(i) }}>{c.dipLab}</span>}
                          {shown === i && <span className={c.tipCls + ' pr-tipin'} style={{ bottom: c.tipB }}><small>{c.tipSpan}</small>{c.tipVal}{c.dip && <em>{c.dipLong}</em>}</span>}
                        </span>
                        <span className="xl">{c.lab}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </>
        )}

        {!isDay && (
          <>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px 18px', marginTop: 14 }}>
              <span className="lg"><span className="sw" style={{ background: 'var(--n-e6)' }} />Used on site</span>
              <span className="lg"><span className="sw" style={{ background: 'var(--n-f0)', boxShadow: 'inset 0 0 0 1px var(--n-e2)' }} />Exported</span>
              <span className="lg"><span className="sw mh" style={{ boxShadow: 'inset 0 0 0 1px var(--n-e2)' }} />Forecast</span>
              <span className="lg"><span className="sw" style={{ background: 'var(--n-0a)' }} />Selected month</span>
            </div>
            <div style={{ overflowX: 'auto', marginTop: 10 }}>
              <div style={{ display: 'flex', gap: 12, minWidth: 760 }}>
                <div style={{ position: 'relative', width: 52, flex: 'none', height: 300 }}>
                  <span className="yl" style={{ bottom: 0 }}>0</span>
                  <span className="yl" style={{ bottom: 60 }}>5</span>
                  <span className="yl" style={{ bottom: 120 }}>10</span>
                  <span className="yl" style={{ bottom: 180 }}>15</span>
                  <span className="yl" style={{ bottom: 240 }}>20</span>
                  <span className="yl" style={{ bottom: 280, color: 'var(--n-8a)' }}>MWh</span>
                </div>
                <div style={{ position: 'relative', flex: 1, minWidth: 0 }}>
                  <div style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 300, pointerEvents: 'none' }}>
                    <span className="gl" style={{ bottom: 0 }} /><span className="gl" style={{ bottom: 60 }} /><span className="gl" style={{ bottom: 120 }} /><span className="gl" style={{ bottom: 180 }} /><span className="gl" style={{ bottom: 240 }} />
                  </div>
                  <div style={{ position: 'relative', display: 'flex' }}>
                    {mcols.map((m, i) => (
                      <button key={m.lab} className={m.cls} onClick={() => setMonth(i)} aria-pressed={m.sel} aria-label={m.aria} {...colEvents(i)}>
                        <span className="plot" style={{ display: 'block', height: 300 }}>
                          <span className="mstack hx-grow-y" style={{ width: 44, marginLeft: -22, ...k(i * 2) }}>{m.blocks.map((b, kk) => (<span key={kk} className={b.cls} style={{ height: b.h + 'px' }} />))}</span>
                          {shown === i && <span className={m.tipCls + ' pr-tipin'} style={{ bottom: m.tipB }}>{m.tip}<small>{m.tipSub}</small></span>}
                        </span>
                        <span className="xl">{m.lab}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </>
        )}
        </div>

        <div className="fs" style={{ gridTemplateColumns: 'repeat(6, minmax(0, 1fr))', marginTop: 20 }}>
          {facts.map((f) => (<div key={f.l} className="fc"><div className="fl">{f.l}</div><div key={f.v} className="fv hx-flash">{f.v}</div></div>))}
        </div>
        <p key={why} className="why hx-flash"><b>Why:</b> {why}</p>
        </>
        )}
      </section>

      <div className="hrow">
        <section className="card" aria-label="By inverter" style={{ flex: '1.55 1 620px' }}>
          <div className="ct">By inverter</div>
          <div className="cs">Four 30 kW inverters, three strings each. Performance ratio is for December. Updated {clock(L.t, true)}.</div>
          {!ready ? <CardSkeleton rows={5} /> : (
          <div style={{ overflowX: 'auto', marginTop: 12 }}>
            <table className="t" style={{ minWidth: 700 }}>
              <thead>
                <tr>
                  {COLS.map((c) => {
                    const on = sort?.key === c.key
                    return (
                      <th key={c.key} scope="col" style={{ width: c.w }} aria-sort={on ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}>
                        <button type="button" className={on ? 'pr-sort on' : 'pr-sort'} onClick={() => toggleSort(c.key)}>
                          {c.label}{on && (sort.dir === 'asc' ? <ArrowUp size={13} /> : <ArrowDown size={13} />)}
                        </button>
                      </th>
                    )
                  })}
                  <th scope="col" style={{ width: '22%' }}>Status</th>
                  <th scope="col" style={{ width: '9%' }} aria-label="Actions" />
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => {
                  const soiled = r.id === 'INV-C'
                  const sched = !!scheduled[r.id]
                  const items: MenuEntry[] = [
                    { label: 'View strings', icon: <LayoutGrid size={16} />, onSelect: () => navigate('/strings?s=' + r.first, { viewTransition: true }) },
                    { label: 'Export log CSV', icon: <Download size={16} />, onSelect: () => exportLog(r.id), disabled: exporting },
                    'sep',
                    sched
                      ? { label: 'Cancel inspection', icon: <CalendarClock size={16} />, onSelect: () => cancelInspection(r.id), danger: true }
                      : { label: 'Schedule inspection', icon: <CalendarClock size={16} />, onSelect: () => schedule(r.id) },
                  ]
                  return (
                    <tr key={r.id}>
                      <th scope="row"><div style={INVERTER_TH}>{r.id}</div><div className="sub2">{r.sub}{sched && ' · Inspection Tue 15 Dec'}</div></th>
                      <td>{r.now.toFixed(1)} kW</td>
                      <td>{r.today.toFixed(1)} kWh</td>
                      <td>{r.dec.toLocaleString('en-US')} kWh</td>
                      <td style={soiled ? { color: 'var(--red-ink)' } : undefined}>{r.pr}%</td>
                      <td>
                        {soiled
                          ? (cleaned
                            ? <Link className="chip cg" to="/strings?s=S-07">Cleaning booked</Link>
                            : <Link className="chip cp" to="/strings?s=S-07">2 strings soiled</Link>)
                          : <span className="chip cn"><span className="ldot" />Normal</span>}
                      </td>
                      <td style={{ textAlign: 'right', paddingRight: 4 }}>
                        {exporting && exportingId === r.id
                          ? <span className="hx-dots" role="status" aria-label={'Exporting log for ' + r.id}><Loader2 size={16} className="hx-spin" /></span>
                          : <Menu items={items} label={'Actions for ' + r.id} />}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
              <tfoot>
                <tr>
                  <th scope="row" style={{ textAlign: 'left', fontWeight: 500, color: 'var(--n-0a)', height: 56, padding: 0 }}>All 12 strings</th>
                  <td style={FOOT_TD}>86.4 kW</td>
                  <td style={FOOT_TD}>364.0 kWh</td>
                  <td style={FOOT_TD}>6,656 kWh</td>
                  <td style={FOOT_TD}>80%</td>
                  <td style={{ height: 56 }}><br /></td>
                  <td style={{ height: 56 }}><br /></td>
                </tr>
              </tfoot>
            </table>
            {rows.length === 0 && <Empty icon={<SearchX size={20} />} title="No inverters" />}
          </div>
          )}
        </section>

        <section className="card" aria-label="Output lost in December" style={{ flex: '1 1 400px', display: 'flex', flexDirection: 'column' }}>
          <div className="ct">Output lost in December</div>
          <div className="cs">Against what the panels could make in clear, cool conditions</div>
          {!ready ? <CardSkeleton rows={6} /> : (
          <>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginTop: 18, flexWrap: 'wrap' }}>
            <span className="big"><CountUp value={LOSS_TOTAL} /><span className="unit">kWh</span></span>
            <span className="mini">about $430 at $0.21/kWh</span>
          </div>
          <div style={{ marginTop: 14 }}>
            {LOSSES.map((l, i) => (
              <button key={l.id} type="button" className="lrow2 pr-lrow" aria-pressed={cause === l.id} onClick={() => setCause(l.id)}>
                <span style={l.red ? { color: 'var(--red-ink)' } : undefined}>{l.label}</span>
                <span className="track pr-track"><span className="hx-grow-x" style={{ width: l.w, background: l.color, ...k(i) }} /></span>
                <span className="v" style={l.red ? { color: 'var(--red-ink)' } : undefined}>{l.v.toLocaleString('en-US')} kWh</span>
              </button>
            ))}
          </div>
          <p key={loss.id} className="why hx-flash" style={{ marginTop: 'auto', paddingTop: 16 }}><b>Why:</b> {loss.why}{' '}<span className="pr-note">{Math.round((loss.v / LOSS_TOTAL) * 100)}% of the total.</span></p>
          <div style={{ paddingTop: 14, display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
            {cleaned ? (
              <>
                <span className="chip cg"><span className="ldot" />Cleaning booked · {CLEANING_DAY}</span>
                <button type="button" className="lnk" onClick={() => { unbook([...SOILED]); toast({ title: 'Cleaning booking cancelled', sub: 'S-07 and S-08', tone: 'info', action: { label: 'Undo', run: () => book([...SOILED]) } }) }}>Cancel booking</button>
                <span className="pr-note">{ME.name} · {CONTRACTOR.company}</span>
              </>
            ) : (
              <button type="button" className="btn2" onClick={bookCleaning} disabled={booking} aria-busy={booking}>
                {booking ? <Loader2 size={19} className="hx-spin" /> : <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 3.5c3 3.6 5.5 6.6 5.5 9.6a5.5 5.5 0 0 1-11 0c0-3 2.5-6 5.5-9.6z" /></svg>}
                {booking ? 'Booking…' : 'Book cleaning for ' + CLEANING_DAY}
              </button>
            )}
          </div>
          </>
          )}
        </section>
      </div>
    </>
  )
}
