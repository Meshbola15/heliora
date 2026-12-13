import { useRef, useState } from 'react'
import type { CSSProperties, KeyboardEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { Copy, FileDown, Loader2, Search, Sun } from 'lucide-react'
import { useLive } from '../state/live'
import { CHARGE_LIMIT, clock as siteClock } from '../data/telemetry'
import { useApp } from '../state/context'
import Seg from '../ui/Seg'
import Menu from '../ui/Menu'
import CountUp from '../ui/CountUp'
import { CardSkeleton, Empty } from '../ui/Layout'
import { usePageReady, usePending, failOnce } from '../ui/hooks'
import './Storage.css'

const PAST = [-20, 0, 0, 0, 0, 0, 0, 0, 0, 7, 8, 6, 30]
const PAST_IMPORT = [2, 22, 22, 22, 22, 22, 24, 21, 11, 0, 0, 0, 0]
const CHARGE: Record<number, number> = { 13: 30, 14: 26, 15: 10 }
const DEMAND: Record<number, number> = { 16: 8, 17: 24, 18: 32, 19: 30, 20: 28, 21: 26, 22: 24, 23: 22 }
const CAP = 200
const PXPCT = 2.4

function pad(n: number): string {
  return (n < 10 ? '0' : '') + n
}

function clock(t: number | null): string {
  const m = Math.round(((t ?? 0) * 60) / 5) * 5
  return pad(Math.floor(m / 60)) + ':' + pad(m % 60)
}

interface Sim {
  end: number[]
  start: number[]
  imp: number[]
  lasts: number | null
  dis: number
}

function simulate(F: number): Sim {
  let soc = 60
  const end: number[] = []
  const imp: number[] = []
  const start: number[] = []
  let lasts: number | null = null
  let dis = 0
  for (let h = 0; h < 24; h++) {
    start.push(soc)
    if (h <= 12) {
      soc += PAST[h]
      imp.push(PAST_IMPORT[h])
    } else if (CHARGE[h] !== undefined) {
      soc += CHARGE[h]
      imp.push(0)
    } else {
      const d = DEMAND[h]
      const room = Math.max(0, soc - F)
      const take = Math.min(d, room)
      if (take < d && lasts === null) lasts = h + take / d
      soc -= take
      dis += take
      imp.push(d - take)
    }
    end.push(soc)
  }
  return { end, start, imp, lasts, dis }
}

const BASE = simulate(40)


interface Seg {
  cls: string
  h: string | number
}

interface SessionRec {
  id: string
  day: string
  range: string
  kind: 'charge' | 'discharge'
  kwh: number
  from: number
  to: number
  dur: string
  use: string
  date: string
}

const SESSIONS: SessionRec[] = [
  { id: 'SES-1212-0920', day: 'Today', range: '09:20 – now', kind: 'charge', kwh: 71, from: 20, to: 56, dur: '4 h 20 min', use: 'Solar surplus', date: '2026-12-12' },
  { id: 'SES-1212-0000', day: 'Today', range: '00:00 – 00:55', kind: 'discharge', kwh: -20, from: 30, to: 20, dur: '55 min', use: 'Site load', date: '2026-12-12' },
  { id: 'SES-1211-1545', day: 'Fri 11 Dec', range: '15:45 – 23:59', kind: 'discharge', kwh: -122, from: 91, to: 30, dur: '8 h 14 min', use: 'Site load', date: '2026-12-11' },
  { id: 'SES-1211-0905', day: 'Fri 11 Dec', range: '09:05 – 15:45', kind: 'charge', kwh: 142, from: 20, to: 91, dur: '6 h 40 min', use: 'Solar surplus', date: '2026-12-11' },
  { id: 'SES-1210-1550', day: 'Thu 10 Dec', range: '15:50 – 21:05', kind: 'discharge', kwh: -138, from: 89, to: 20, dur: '5 h 15 min', use: 'Site load', date: '2026-12-10' },
  { id: 'SES-1210-0910', day: 'Thu 10 Dec', range: '09:10 – 15:50', kind: 'charge', kwh: 138, from: 20, to: 89, dur: '6 h 40 min', use: 'Solar surplus', date: '2026-12-10' },
]

interface UnitRec {
  id: string
  rack: string
  pct: number
  stored: string
  kw: number
  temp: number
  health: number
  spread: number
  cellMin: string
  cellMax: string
  balanced: string
  chip: string
  chipCls: string
}

const UNITS: UnitRec[] = [
  { id: 'A', rack: 'Rack 1', pct: 57, stored: '28.4', kw: 7.6, temp: 23, health: 98, spread: 8, cellMin: '3.318', cellMax: '3.326', balanced: 'Tue 8 Dec, 02:10', chip: 'Normal', chipCls: 'chip cn' },
  { id: 'B', rack: 'Rack 1', pct: 55, stored: '27.6', kw: 7.4, temp: 24, health: 97, spread: 11, cellMin: '3.316', cellMax: '3.327', balanced: 'Tue 8 Dec, 02:10', chip: 'Normal', chipCls: 'chip cn' },
  { id: 'C', rack: 'Rack 2', pct: 56, stored: '27.9', kw: 7.6, temp: 22, health: 96, spread: 24, cellMin: '3.309', cellMax: '3.333', balanced: 'Sun 6 Dec, 01:45', chip: 'Balancing tonight', chipCls: 'chip cgy' },
  { id: 'D', rack: 'Rack 2', pct: 54, stored: '27.1', kw: 7.4, temp: 23, health: 97, spread: 9, cellMin: '3.317', cellMax: '3.326', balanced: 'Tue 8 Dec, 02:10', chip: 'Normal', chipCls: 'chip cn' },
]

type Filter = 'all' | 'charge' | 'discharge'

interface Col {
  h: number
  cls: string
  sel: boolean
  lab: string
  segs: Seg[]
  tipB: number
  tipCls: string
  tipSpan: string
  tipVal: string
  tipSub: string
  aria: string
}

const dchipUp = (
  <span className="dup"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 19V6M6.5 11.5L12 6l5.5 5.5"></path></svg></span>
)
const tick = (
  <span className="dup"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"></path></svg></span>
)

// Segment counts are fixed per column (from the 20% floor layout) so bars can animate their height.
const SEG_N: number[] = (() => {
  const s = simulate(40)
  return s.end.map((lv, h) => {
    const H = Math.max(8, Math.round((lv / CAP) * 100 * PXPCT))
    return h > 13 && H > 30 ? Math.max(2, Math.round((H + 4) / 58)) : 1
  })
})()

function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/csv' }))
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  URL.revokeObjectURL(url)
}

export default function Storage() {
  const ready = usePageReady('storage')
  const L = useLive()
  // Units share charge in proportion to the 13:40 BMS read; temperatures follow the pack.
  const units: UnitRec[] = UNITS.map((x) => {
    const stored = (Number(x.stored) / 111) * L.stored
    return { ...x, stored: stored.toFixed(1), pct: Math.round((stored / 50) * 100), kw: (x.kw / 30) * L.battery, temp: Math.round(x.temp + (L.cellTemp - 24)) }
  })
  const bState = L.battery >= CHARGE_LIMIT - 0.1 ? `Charging from solar at its ${CHARGE_LIMIT} kW limit`
    : L.battery > 0.3 ? `Charging from solar at ${L.battery.toFixed(1)} kW`
    : L.battery < -0.3 ? `Covering the site at ${(-L.battery).toFixed(1)} kW`
    : L.soc >= 99.5 ? 'Full · surplus exports to the grid' : 'Idle · holding charge'
  const sinceStart = Math.max(0, L.t - (9 * 3600 + 20 * 60))
  const sessions = SESSIONS.map((x) => x.id === 'SES-1212-0920'
    ? { ...x, kwh: Math.round(L.today.charged), to: Math.round(L.soc), dur: `${Math.floor(sinceStart / 3600)} h ${Math.floor((sinceStart % 3600) / 60)} min` }
    : x)
  const { floor, setFloor, toast } = useApp()
  const navigate = useNavigate()
  const [hour, setHour] = useState(13)
  const [hov, setHov] = useState<number | null>(null)
  const [flash, setFlash] = useState(0)
  const [moved, setMoved] = useState(false)
  const [unit, setUnit] = useState('C')
  const [filter, setFilter] = useState<Filter>('all')
  const [q, setQ] = useState('')
  const [busy, setBusy] = useState<string | null>(null)
  const [, runExport] = usePending()
  const plotRef = useRef<HTMLDivElement>(null)

  const F = (floor * CAP) / 100
  const sim = simulate(F)
  const nowLevel = 111

  function pickHour(h: number) {
    setHour(h)
    setMoved(true)
  }
  function applyFloor(v: number) {
    setFloor(v)
    setMoved(true)
    setFlash((n) => n + 1)
  }
  function changeFloor(v: number) {
    if (v === floor) return
    const prev = floor
    applyFloor(v)
    toast({
      title: 'Reserve floor set to ' + v + '%',
      sub: 'Holds ' + Math.round((v * CAP) / 100) + ' kWh in reserve (' + Math.abs(Math.round(((v - prev) * CAP) / 100)) + ' kWh ' + (v > prev ? 'more' : 'less') + ') · applies from ' + siteClock(L.t),
      tone: 'success',
      action: { label: 'Undo', run: () => applyFloor(prev) },
    })
  }

  const tipHour = hov ?? hour
  const cols: Col[] = []
  for (let h = 0; h < 24; h++) {
    const sel = hour === h
    const level = h === 13 ? nowLevel : sim.end[h]
    const pct = (level / CAP) * 100
    const H = Math.max(8, Math.round(pct * PXPCT))
    const cls = sel ? 'qs k' : 'qs g'
    let segs: Seg[]
    const n = SEG_N[h]
    if (n > 1) {
      const ph = ((H - 4 * (n - 1)) / n).toFixed(1)
      segs = []
      for (let k = 0; k < n; k++) segs.push({ cls, h: ph })
    } else {
      segs = [{ cls, h: H }]
    }
    const span = pad(h) + ':00–' + pad((h + 1) % 24) + ':00' + (h === 13 ? ' · now' : h > 13 ? ' · forecast' : '')
    const ch = Math.round(level - sim.start[h])
    cols.push({
      h,
      cls: sel ? 'col on' : 'col',
      sel,
      lab: pad(h),
      segs,
      tipB: Math.max(H - 64, 16),
      tipCls: h >= 20 ? 'tip2 l' : 'tip2 r',
      tipSpan: span,
      tipVal: Math.round(pct) + '%',
      tipSub: Math.round(level) + ' kWh · ' + (ch > 0 ? '+' : ch < 0 ? '−' : '') + Math.abs(ch) + ' kWh',
      aria: span + ', ' + Math.round(pct) + ' percent charged, ' + Math.round(level) + ' kilowatt-hours',
    })
  }

  function onKey(e: KeyboardEvent<HTMLDivElement>) {
    const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : e.key === 'Home' ? -24 : e.key === 'End' ? 24 : 0
    if (!d) return
    e.preventDefault()
    const next = Math.min(23, Math.max(0, (e.key === 'Home' ? 0 : e.key === 'End' ? 23 : hour + d)))
    pickHour(next)
    plotRef.current?.querySelector<HTMLElement>('[data-h="' + next + '"]')?.focus()
  }

  const hr = hour
  const endL = hr === 13 ? nowLevel : sim.end[hr]
  const change = Math.round(endL - sim.start[hr])
  const atFloor = Math.round(sim.start[hr]) <= F && change === 0
  const flow = change > 0 ? 'Charging from solar' : change < 0 ? 'Covering site load' : atFloor ? 'Idle at the floor' : 'Idle'
  let why: string
  if (hr === 0) why = 'Covered the site until it reached the 20% floor at 00:55, then the grid took over.'
  else if (hr <= 8) why = 'At the 20% floor, so the grid covered the site until solar picked up.'
  else if (hr <= 11) why = 'Solar ran ahead of site load, and the surplus charged the battery.'
  else if (hr === 12) why = 'Clear sky. The battery charged at its 30 kW limit and the rest was exported.'
  else if (hr === 13) why = 'In progress. Charging at the 30 kW limit; 61% expected by 14:00.'
  else if (hr <= 15) why = 'Forecast. Still charging from the solar surplus, peaking at 79% at 15:00.'
  else if (sim.imp[hr] > 0 && sim.start[hr] > F)
    why = 'Forecast. The battery reaches the ' + floor + '% floor at about ' + clock(sim.lasts) + ', then the grid takes over.'
  else if (sim.imp[hr] > 0) why = 'Forecast. Held at the ' + floor + '% floor; the grid covers the site.'
  else why = 'Forecast. Solar is below site load, so the battery covers the gap.'

  const facts = [
    { l: hr === 13 ? 'Hour · now' : hr > 13 ? 'Hour · forecast' : 'Hour', v: pad(hr) + ':00–' + pad((hr + 1) % 24) + ':00' },
    { l: hr === 13 ? 'Level now' : 'Level at end', v: Math.round((endL / CAP) * 100) + '% · ' + Math.round(endL) + ' kWh' },
    { l: 'Change', v: (change > 0 ? '+' : change < 0 ? '−' : '') + Math.abs(change) + ' kWh' },
    { l: 'What it did', v: flow },
    { l: 'Grid import', v: Math.round(sim.imp[hr]) + ' kWh' },
  ]

  const extra = Math.round(BASE.dis - sim.dis)
  const floorNote =
    extra > 0
      ? 'Keeps ' + Math.round(F) + ' kWh for outages, but buys ' + extra + ' kWh more from the grid tonight (about $' + (extra * 0.21).toFixed(2) + ').'
      : 'Keeps 40 kWh for outages and uses the most solar after dark.'
  const floorPct = floor
  const floorPx = Math.round(floor * PXPCT)
  const lasts = clock(sim.lasts)
  const fl = flash > 0 ? 'hx-flash' : undefined

  const u = units.find((x) => x.id === unit) ?? units[0]

  const shown = sessions.filter((s) => (filter === 'all' || s.kind === filter) &&
    (q.trim() === '' || (s.day + ' ' + s.range + ' ' + s.use + ' ' + (s.kind === 'charge' ? 'charging' : 'discharging')).toLowerCase().includes(q.trim().toLowerCase())))

  async function exportSession(s: SessionRec) {
    setBusy(s.id)
    const fail = failOnce('telemetry-archive')
    try {
      await runExport({ fail, ms: 1100 })
      const name = 'westgate-battery-' + s.id.toLowerCase() + '.csv'
      download(name, 'session_id,site,date,window,type,energy_kwh,soc_start_pct,soc_end_pct,duration,source_or_use\n' +
        [s.id, 'Westgate Depot', s.date, '"' + s.range + '"', s.kind, s.kwh, s.from, s.to, '"' + s.dur + '"', '"' + s.use + '"'].join(',') + '\n')
      toast({ title: 'Session exported', sub: name, tone: 'success' })
    } catch {
      toast({ title: 'Export failed', sub: 'The telemetry archive didn’t respond.', tone: 'error', action: { label: 'Try again', run: () => { void exportSession(s) } } })
    } finally {
      setBusy(null)
    }
  }

  function copySummary(s: SessionRec) {
    const t = s.day + ' ' + s.range + ': ' + (s.kind === 'charge' ? 'charged ' : 'discharged ') + Math.abs(s.kwh) + ' kWh, ' + s.from + '% to ' + s.to + '%, ' + s.use.toLowerCase()
    void navigator.clipboard?.writeText(t)
    toast({ title: 'Summary copied', sub: t, tone: 'success' })
  }

  return (
    <>
      <div className="ph">
        <div><div className="d">Saturday, 12 December 2026</div><h1>Storage</h1></div>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 10, height: 46, padding: '0 20px 0 16px', borderRadius: 23, background: 'var(--n-ff)', fontSize: 15.5, whiteSpace: 'nowrap' }}><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="7" width="16" height="10" rx="2.5"></rect><path d="M21 10.5v3"></path></svg>200 kWh LFP battery</span>
      </div>

      <div className="hrow">
        <section className="card" aria-label="Battery now" style={{ flex: '1.75 1 520px', display: 'flex', flexDirection: 'column' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
            <span className="ct">Battery now</span>
            <span className="mini"><span className="ldot hx-live"></span>Live · {siteClock(L.t)}</span>
          </div>
          {!ready ? <CardSkeleton rows={4} /> : (<>
            <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginTop: 18, flexWrap: 'wrap' }}>
              <span className="big"><CountUp value={L.soc} /><span className="unit">%</span></span>
              <span className="mini tnum">{Math.round(L.stored)} of 200 kWh</span>
            </div>
            <div style={{ marginTop: 16 }}><span className="dchip">{L.battery > 0.3 && dchipUp}{bState}</span></div>
            <div className="fs" style={{ gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', marginTop: 20 }}>
              <div className="fc"><div className="fl">Power</div><div className="fv">{L.battery >= 0 ? '+' : '−'}<CountUp value={Math.abs(L.battery)} decimals={1} duration={600} /> kW</div></div>
              <div className="fc"><div className="fl">Peaks today</div><div className="fv">79% at 15:00</div></div>
              <div className="fc"><div className="fl">Lasts until · {floorPct}% floor</div><div className="fv"><span key={flash} className={fl}>about {lasts}</span></div></div>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '12px 16px', marginTop: 'auto', paddingTop: 22 }}>
              <span style={{ fontSize: 15 }}>Reserve floor</span>
              <Seg role="radiogroup" label="Reserve floor" value={floor} onChange={changeFloor}
                options={[20, 30, 40].map((v) => ({ value: v, label: v + '%' }))} />
              <span style={{ fontSize: 14, color: 'var(--n-6b)', flex: '1 1 240px', lineHeight: 1.4 }}><span key={flash} className={fl}>{floorNote}</span></span>
            </div>
          </>)}
        </section>

        <div style={{ flex: '1 1 300px', display: 'flex', flexDirection: 'column', gap: 16 }}>
          <section className="card stat" aria-label="Battery health" style={{ flex: '1 1 auto', minHeight: 0 }}>
            <span className="ct">Health</span>
            <span className="cs">Capacity left vs new</span>
            {!ready ? <CardSkeleton rows={2} /> : (
              <div style={{ marginTop: 'auto', paddingTop: 18 }}>
                <span className="big"><CountUp value={97} /><span className="unit">%</span></span>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 12, flexWrap: 'wrap' }}>{tick}<span style={{ fontSize: 14.5, color: 'var(--n-6b)' }}>412 cycles since March 2022</span></div>
              </div>
            )}
          </section>

          <section className="card stat" aria-label="Cell temperature" style={{ flex: '1 1 auto', minHeight: 0 }}>
            <span className="ct">Cell temperature</span>
            <span className="cs">Warmest cell right now</span>
            {!ready ? <CardSkeleton rows={2} /> : (
              <div style={{ marginTop: 'auto', paddingTop: 18 }}>
                <span className="big"><CountUp value={Math.max(...units.map((x) => x.temp))} /><span className="unit">°C</span></span>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 12, flexWrap: 'wrap' }}>{tick}<span style={{ fontSize: 14.5, color: 'var(--n-6b)' }}>Within the 15–35 °C range · Unit B, {siteClock(L.t)}</span></div>
              </div>
            )}
          </section>
        </div>
      </div>

      <section className="card" aria-label="Charge level today">
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-start', justifyContent: 'space-between', gap: '12px 24px' }}>
          <div>
            <div className="ct">Charge level today</div>
            <div className="cs">Level at the end of each hour. Pick an hour to see what the battery did.</div>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px 18px', paddingTop: 4 }}>
            <span className="lg"><span style={{ width: 12, height: 16, borderRadius: 6, background: 'var(--n-e5)' }}></span>Recorded</span>
            <span className="lg"><span style={{ display: 'inline-flex', flexDirection: 'column', gap: 3 }}><span style={{ width: 12, height: 6, borderRadius: 3, background: 'var(--n-bd)' }}></span><span style={{ width: 12, height: 6, borderRadius: 3, background: 'var(--n-bd)' }}></span></span>Forecast</span>
            <span className="lg"><span style={{ width: 12, height: 16, borderRadius: 6, background: 'var(--n-0a)' }}></span>Selected hour</span>
            <span className="lg"><span style={{ width: 18, borderTop: '1.5px dashed #E5484D' }}></span>Reserve floor</span>
          </div>
        </div>
        {!ready ? <CardSkeleton chart={300} rows={2} /> : (<>
        <div style={{ overflowX: 'auto', marginTop: 18 }}>
          <div style={{ display: 'flex', gap: 12, minWidth: 900 }}>
            <div style={{ position: 'relative', width: 52, flex: 'none', height: 300 }}>
              <span className="yl" style={{ bottom: 0 }}>0%</span>
              <span className="yl" style={{ bottom: 60 }}>25%</span>
              <span className="yl" style={{ bottom: 120 }}>50%</span>
              <span className="yl" style={{ bottom: 180 }}>75%</span>
              <span className="yl" style={{ bottom: 240 }}>100%</span>
            </div>
            <div style={{ position: 'relative', flex: 1, minWidth: 0 }}>
              <div style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 300, pointerEvents: 'none' }}>
                <span className="gl" style={{ bottom: 0 }}></span><span className="gl" style={{ bottom: 60 }}></span><span className="gl" style={{ bottom: 120 }}></span><span className="gl" style={{ bottom: 180 }}></span><span className="gl" style={{ bottom: 240 }}></span>
                <span className="floor st-floor" style={{ bottom: floorPx }}><span className="floorl">{floorPct}% floor</span></span>
              </div>
              <div ref={plotRef} role="group" aria-label="Charge level by hour. Use the arrow keys to change hour." onKeyDown={onKey} style={{ position: 'relative', display: 'flex' }}>
                {cols.map((c) => (
                  <button key={c.h} data-h={c.h} className={c.cls} onClick={() => pickHour(c.h)} onMouseEnter={() => setHov(c.h)} onMouseLeave={() => setHov(null)}
                    onFocus={() => setHov(c.h)} onBlur={() => setHov(null)} aria-pressed={c.sel} aria-label={c.aria} tabIndex={c.sel ? 0 : -1}>
                    <span className="plot" style={{ display: 'block', height: 300 }}>
                      <span className="qrow" style={{ justifyContent: 'center', padding: 0 }}><span className="q w12 hx-grow-y" style={{ '--k': c.h } as CSSProperties}>{c.segs.map((sg, i) => (<span key={i} className={sg.cls} style={{ height: sg.h + 'px' }}></span>))}</span></span>
                      {tipHour === c.h && <span className={c.tipCls + ' st-tip'} style={{ bottom: c.tipB }}><small>{c.tipSpan}</small>{c.tipVal}<small className="st-sub">{c.tipSub}</small></span>}
                    </span>
                    <span className="xl">{c.lab}</span>
                  </button>
                ))}
                <span className="nowl" style={{ left: Math.min(100, (L.t / 864)) + '%', transition: 'left 1s linear', height: 300 }}></span>
                <span className="nowc" style={{ left: Math.min(100, (L.t / 864)) + '%', transition: 'left 1s linear' }}>Now · {siteClock(L.t)}</span>
              </div>
            </div>
          </div>
        </div>
        <div className="fs" style={{ gridTemplateColumns: 'repeat(5, minmax(0, 1fr))', marginTop: 20 }}>
          {facts.map((f) => (<div key={f.l} className="fc"><div className="fl">{f.l}</div><div className="fv"><span key={hr + ':' + flash + ':' + f.v} className={moved ? 'hx-flash' : undefined}>{f.v}</span></div></div>))}
        </div>
        <p className="why"><b>Why:</b> {why}</p>
        </>)}
      </section>

      <section className="card" aria-label="Battery units">
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-start', justifyContent: 'space-between', gap: '12px 24px' }}>
          <div>
            <div className="ct">Battery units</div>
            <div className="cs">Four 50 kWh modules in two racks, charging together. Cell spread is the gap between the highest and lowest cell. Select a unit for detail.</div>
          </div>
          <span className="mini">4 units · 200 kWh · BMS read {siteClock(L.t, true)}</span>
        </div>
        {!ready ? <CardSkeleton rows={5} /> : (<>
        <div style={{ overflowX: 'auto', marginTop: 12 }}>
          <table className="t" style={{ minWidth: 900 }}>
            <thead>
              <tr>
                <th scope="col" style={{ width: '18%' }}>Unit</th>
                <th scope="col" style={{ width: '18%' }}>Charge</th>
                <th scope="col" style={{ width: '11%' }}>Stored</th>
                <th scope="col" style={{ width: '10%' }}>Power</th>
                <th scope="col" style={{ width: '9%' }}>Temp</th>
                <th scope="col" style={{ width: '9%' }}>Health</th>
                <th scope="col" style={{ width: '10%' }}>Cell spread</th>
                <th scope="col" style={{ width: '15%' }}>Status</th>
              </tr>
            </thead>
            <tbody>
              {units.map((x, i) => (
                <tr key={x.id} className={x.id === unit ? 'st-row on' : 'st-row'} onClick={() => setUnit(x.id)}>
                  <th scope="row"><button type="button" className="st-unit" aria-pressed={x.id === unit} onClick={() => setUnit(x.id)}><span style={{ display: 'block', fontWeight: 500, color: 'var(--n-0a)', fontSize: 15 }}>Unit {x.id}</span><span className="sub2" style={{ display: 'block' }}>{x.rack} · 50 kWh</span></button></th>
                  <td><div style={{ display: 'flex', alignItems: 'center', gap: 12 }}><span className="trk" style={{ width: 96 }}><span className="hx-grow-x" style={{ '--k': i, width: x.pct + '%', background: 'var(--n-0a)' } as CSSProperties}></span></span><span>{x.pct}%</span></div></td>
                  <td>{x.stored} kWh</td>
                  <td className="tnum">{x.kw >= 0 ? '+' : '−'}{Math.abs(x.kw).toFixed(1)} kW</td>
                  <td>{x.temp} °C</td>
                  <td>{x.health}%</td>
                  <td style={x.spread > 20 ? { color: 'var(--red-ink)' } : undefined}>{x.spread} mV</td>
                  <td><span className={x.chipCls}>{x.chip === 'Normal' && <span className="ldot"></span>}{x.chip}</span></td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <th scope="row" style={{ textAlign: 'left', fontWeight: 500, color: 'var(--n-0a)', height: 56, padding: 0 }}>All units</th>
                <td className="tnum" style={{ fontWeight: 500, height: 56 }}>{Math.round(L.soc)}%</td>
                <td className="tnum" style={{ fontWeight: 500, height: 56 }}>{L.stored.toFixed(1)} kWh</td>
                <td className="tnum" style={{ fontWeight: 500, height: 56 }}>{L.battery >= 0 ? '+' : '−'}{Math.abs(L.battery).toFixed(1)} kW</td>
                <td className="tnum" style={{ fontWeight: 500, height: 56 }}>{Math.round(L.cellTemp)} °C max</td>
                <td style={{ fontWeight: 500, height: 56 }}>97%</td>
                <td style={{ height: 56 }}><br /></td>
                <td style={{ height: 56 }}><br /></td>
              </tr>
            </tfoot>
          </table>
        </div>
        <div key={u.id} className="st-detail">
          <div className="cs" style={{ margin: 0 }}>Unit {u.id} · {u.rack}</div>
          <div className="fs" style={{ gridTemplateColumns: 'repeat(5, minmax(0, 1fr))', marginTop: 10 }}>
            <div className="fc"><div className="fl">Cell range</div><div className="fv">{u.cellMin}–{u.cellMax} V</div></div>
            <div className="fc"><div className="fl">Spread · 20 mV target</div><div className="fv" style={u.spread > 20 ? { color: 'var(--red-ink)' } : undefined}>{u.spread} mV</div></div>
            <div className="fc"><div className="fl">Current · 512 V</div><div className="fv">+{((u.kw * 1000) / 512).toFixed(1)} A</div></div>
            <div className="fc"><div className="fl">Last balanced</div><div className="fv">{u.balanced}</div></div>
            <div className="fc"><div className="fl">Cycles</div><div className="fv">412</div></div>
          </div>
        </div>
        <p className="why"><b>Why:</b> Unit C’s cells have drifted 24 mV apart, more than the 20 mV target. It will rebalance tonight once it reaches the floor. Nothing to do unless it happens again.</p>
        </>)}
      </section>

      <div className="hrow">
        <section className="card" aria-label="Recent sessions" style={{ flex: '1.55 1 620px' }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-start', justifyContent: 'space-between', gap: '12px 24px' }}>
            <div>
              <div className="ct">Recent sessions</div>
              <div className="cs">Each charge or discharge run, newest first</div>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 10 }}>
              <label className="srch st-srch"><Search size={16} aria-hidden="true" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search sessions" aria-label="Search sessions" /></label>
              <Seg label="Session type" value={filter} onChange={setFilter}
                options={[{ value: 'all', label: 'All' }, { value: 'charge', label: 'Charge' }, { value: 'discharge', label: 'Discharge' }]} />
            </div>
          </div>
          {!ready ? <CardSkeleton rows={5} /> : shown.length === 0 ? (
            <Empty icon={<Search size={22} />} title="No sessions match" body="Nothing in the last three days fits that filter."
              action={<button type="button" className="btn2" onClick={() => { setFilter('all'); setQ('') }}>Clear filters</button>} />
          ) : (
          <div style={{ overflowX: 'auto', marginTop: 12 }}>
            <table className="t" style={{ minWidth: 700 }}>
              <thead>
                <tr>
                  <th scope="col" style={{ width: '18%' }}>When</th>
                  <th scope="col" style={{ width: '18%' }}>Type</th>
                  <th scope="col" style={{ width: '14%' }}>Energy</th>
                  <th scope="col" style={{ width: '16%' }}>Level</th>
                  <th scope="col" style={{ width: '15%' }}>Duration</th>
                  <th scope="col" style={{ width: '19%' }}>Source or use</th>
                  <th scope="col" style={{ width: 48 }}><span className="sr-only" style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)' }}>Actions</span></th>
                </tr>
              </thead>
              <tbody>
                {shown.map((s) => (
                  <tr key={s.id}>
                    <th scope="row"><div style={{ fontWeight: 500 }}>{s.day}</div><div className="sub2">{s.range}</div></th>
                    <td><span className={s.kind === 'charge' ? 'chip cg' : 'chip cgy'}>{s.kind === 'charge' ? 'Charging' : 'Discharging'}</span></td>
                    <td>{(s.kwh > 0 ? '+' : '−') + Math.abs(s.kwh)} kWh</td>
                    <td>{s.from}% → {s.to}%</td>
                    <td>{s.dur}</td>
                    <td>{s.use}</td>
                    <td className="st-act">
                      {busy === s.id ? <Loader2 size={16} className="hx-spin" aria-label="Exporting" style={{ margin: '0 10px' }} /> : (
                        <Menu label={'Actions for session ' + s.id} items={[
                          { heading: s.id },
                          { label: 'Export session CSV', icon: <FileDown size={16} />, onSelect: () => { void exportSession(s) }, disabled: busy !== null },
                          { label: 'Copy summary', icon: <Copy size={16} />, onSelect: () => copySummary(s) },
                          'sep',
                          { label: 'See solar output', icon: <Sun size={16} />, onSelect: () => { void navigate('/production', { viewTransition: true }) } },
                        ]} />
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          )}
        </section>

        <section className="card" aria-label="Battery details" style={{ flex: '1 1 380px' }}>
          <div className="ct">Battery details</div>
          <div className="cs">Installed March 2022 with the array</div>
          {!ready ? <CardSkeleton rows={6} /> : (
          <div className="flist" style={{ marginTop: 10 }}>
            <div className="frow"><span>Chemistry</span><span>LFP</span></div>
            <div className="frow"><span>Usable capacity</span><span>200 kWh · 4 × 50 kWh</span></div>
            <div className="frow"><span>Charge / discharge limit</span><span>30 kW / 40 kW</span></div>
            <div className="frow"><span>Round-trip efficiency</span><span>94%</span></div>
            <div className="frow"><span>Cycles</span><span>412 of 6,000 warranted</span></div>
            <div className="frow"><span>Warranty</span><span>Until March 2032</span></div>
            <div className="frow"><span>Firmware</span><span>4.2.1 · up to date</span></div>
          </div>
          )}
        </section>
      </div>
    </>
  )
}
