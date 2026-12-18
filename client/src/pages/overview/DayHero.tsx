import './DayHero.css'
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { Pause, Play } from 'lucide-react'
import { CAPACITY_KWP, clock } from '../../data/telemetry'
import { DAY_END, DAY_START, hhmm, momentAt, powerAt, type Moment } from '../../data/day'
import { useLive } from '../../state/live'
import { useTheme } from '../../state/theme'
import { afterIntro, Meter, still } from '../../ui/motion'
import { skyAt } from './sky'
import type DepotScene from './DepotScene'
import type { Anchor } from './DepotScene'

const SPAN = DAY_END - DAY_START
const at = (t: number) => ((t - DAY_START) / SPAN) * 100
const PEAK = 96
const CURVE = Array.from({ length: 161 }, (_, i) => {
  const t = DAY_START + (SPAN * i) / 160
  return `${i ? 'L' : 'M'}${i * 10} ${(100 - (powerAt(t) / PEAK) * 100).toFixed(1)}`
}).join(' ')
const HOURS_SHOWN = [6, 9, 12, 15, 18]
const kw = (n: number) => Math.abs(n).toFixed(1)

type Props = {
  booked: Record<string, true>
  /** What to say about a string when the pointer is over its panels. */
  describe: (id: string) => ReactNode
  onPick: (id: string) => void
  alert: ReactNode
  actions: ReactNode
}

/** The depot and its day. Drag the sun, or the timeline, to see any moment from sunrise to dark. */
export default function DayHero({ booked, describe, onPick, alert, actions }: Props) {
  const L = useLive()
  const { theme } = useTheme()
  const now = Math.min(DAY_END, L.t / 3600)
  const [scrub, setScrub] = useState<number | null>(null)
  const [playing, setPlaying] = useState(false)
  const [string, setString] = useState<string | null>(null)
  const [failed, setFailed] = useState(false)
  const canvas = useRef<HTMLCanvasElement>(null)
  const scene = useRef<DepotScene | null>(null)
  const tags = useRef<HTMLDivElement>(null)
  const raf = useRef(0)
  const nowRef = useRef(now)
  useEffect(() => { nowRef.current = now }, [now])

  const live = scrub === null
  const t = scrub ?? now
  const m = useMemo<Moment>(() => (live
    ? { t: now, solar: L.solar, load: L.load, battery: L.battery, grid: L.grid, soc: L.soc, cloud: 0 }
    : momentAt(t)), [live, now, t, L])
  const shade = live && L.cloud ? 1 - L.cloud.depth * 1.4 : 1
  const sky = skyAt(t, theme)

  const halt = useCallback(() => { cancelAnimationFrame(raf.current); setPlaying(false) }, [])
  /** Glides the day to a time; `null` means back to the live reading. */
  const glide = useCallback((from: number, to: number | null, ms: number, done?: () => void, linear = false) => {
    cancelAnimationFrame(raf.current)
    if (still()) { setScrub(to); done?.(); return }
    const start = performance.now()
    const tick = (n: number) => {
      const k = Math.min(1, Math.max(0, (n - start) / ms))
      const e = linear ? k : k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2
      const goal = to ?? nowRef.current
      if (k < 1) { setScrub(from + (goal - from) * e); raf.current = requestAnimationFrame(tick) }
      else { setScrub(to); done?.() }
    }
    raf.current = requestAnimationFrame(tick)
  }, [])
  const drag = useCallback((v: number) => {
    halt()
    setScrub(Math.abs(v - nowRef.current) < 0.1 ? null : v)
  }, [halt])
  const back = () => { setPlaying(false); glide(t, null, 1100) }
  const play = () => {
    if (playing) { halt(); return }
    const from = t > DAY_END - 0.5 || live ? DAY_START : t
    setPlaying(true)
    const run = () => glide(from, DAY_END, (14000 * (DAY_END - from)) / SPAN, () => { setPlaying(false); glide(DAY_END, null, 1600) }, true)
    if (live) glide(t, from, 1100, run); else run()
  }
  useEffect(() => () => cancelAnimationFrame(raf.current), [])

  // The scene reads the latest callbacks without being rebuilt.
  const on = useRef({ drag, onPick })
  useEffect(() => { on.current = { drag, onPick } }, [drag, onPick])
  const state = useRef({ m, theme, shade, booked })
  useEffect(() => {
    state.current = { m, theme, shade, booked }
    scene.current?.set(m, theme, shade, booked)
  }, [m, theme, shade, booked])

  useEffect(() => {
    let gone = false
    let stop = () => {}
    const el = canvas.current
    if (!el) return
    import('./DepotScene').then(({ default: Scene }) => {
      if (gone) return
      const s = new Scene(el, {
        place: (p) => {
          for (const node of tags.current?.children ?? []) {
            if (!(node instanceof HTMLElement)) continue
            const xy = p[node.dataset.at as Anchor]
            node.style.visibility = xy ? 'visible' : 'hidden'
            if (xy) node.style.transform = `translate(${xy.x.toFixed(1)}px, ${xy.y.toFixed(1)}px)`
          }
        },
        hover: setString,
        pick: (id) => on.current.onPick(id),
        scrub: (v) => on.current.drag(v),
      }, still())
      scene.current = s
      const c = state.current
      s.set(c.m, c.theme, c.shade, c.booked)
      el.dataset.ready = ''
      stop = afterIntro(() => s.start())
    }).catch(() => { if (!gone) setFailed(true) })
    return () => { gone = true; stop(); scene.current?.dispose(); scene.current = null }
  }, [])

  const ahead = !live && t > now
  const status = live ? `Live · ${clock(L.t)}` : `${ahead ? 'Forecast' : 'Recorded'} · ${hhmm(t)}`
  const grid = m.grid >= -0.05 ? 'Grid export' : 'Grid import'
  const battery = Math.abs(m.battery) < 0.05 ? '' : m.battery > 0 ? '+' : '−'
  const flows = [
    { key: 'site' as const, name: 'Site load', value: `${kw(m.load)} kW` },
    { key: 'battery' as const, name: `Battery · ${Math.round(m.soc)}%`, value: `${battery}${kw(m.battery)} kW` },
    { key: 'grid' as const, name: grid, value: `${kw(m.grid)} kW` },
  ]

  return (
    <section className={`card dh${sky.onDark ? ' dh-night' : ''}${failed ? ' dh-flat' : ''}`} aria-label="Solar output"
      style={{ '--sky': sky.css, '--x': `${at(t)}%`, '--y': powerAt(t) / PEAK } as CSSProperties}>
      <canvas ref={canvas} className="dh-canvas" aria-hidden="true" />

      <div ref={tags} className="dh-tags" aria-hidden="true">
        {flows.map((f) => (
          <div key={f.key} data-at={f.key} className={`dh-tag dh-${f.key}`}><div><span>{f.name}</span><b className="tnum">{f.value}</b></div></div>
        ))}
        <div data-at="sun" className="dh-tag dh-sun"><div><b className="tnum">{live ? clock(L.t) : hhmm(t)}</b></div></div>
        <div data-at="string" className="dh-tag dh-string">{string && <div key={string}>{describe(string)}</div>}</div>
      </div>

      <div className="dh-read">
        <div className="dh-top"><span className="ct">Solar output</span><span className="dh-status tnum">{live && <span className="ldot hx-live" />}{status}</span></div>
        <div className="dh-num"><Meter value={m.solar.toFixed(1)} fast={!live} /><span className="dh-unit">kW</span></div>
        <div className="dh-share tnum">{Math.round((m.solar / CAPACITY_KWP) * 100)}% of {CAPACITY_KWP} kWp</div>
        <div className="dh-alert">{alert}</div>
        <div className="dh-actions">{actions}</div>
      </div>

      <dl className="dh-flows">
        {flows.map((f) => <div key={f.key}><dt>{f.name}</dt><dd className="tnum">{f.value}</dd></div>)}
      </dl>

      <div className="dh-time">
        <button type="button" className="dh-play" onClick={play} aria-label={playing ? 'Pause the day' : 'Play the day'}>
          {playing ? <Pause size={18} fill="currentColor" strokeWidth={0} /> : <Play size={18} fill="currentColor" strokeWidth={0} />}
          <span>{playing ? 'Pause' : 'Play the day'}</span>
        </button>
        <div className="dh-track">
          <svg viewBox="0 0 1600 100" preserveAspectRatio="none" aria-hidden="true">
            <path className="dh-area" d={`${CURVE} L1600 100 L0 100 Z`} />
            <path className="dh-line" d={CURVE} vectorEffect="non-scaling-stroke" />
            <path className="dh-line done" d={CURVE} vectorEffect="non-scaling-stroke" />
          </svg>
          {!live && <span className="dh-now" style={{ left: `${at(now)}%` }} aria-hidden="true" />}
          <span className="dh-knob" aria-hidden="true" />
          <input type="range" min={DAY_START} max={DAY_END} step={1 / 12} value={t} aria-label="Time of day"
            aria-valuetext={`${hhmm(t)}, ${m.solar.toFixed(1)} kilowatts${live ? ', live' : ahead ? ', forecast' : ', recorded'}`}
            onChange={(e) => drag(Number(e.target.value))} />
          <div className="dh-hours" aria-hidden="true">{HOURS_SHOWN.map((h) => <span key={h} style={{ left: `${at(h)}%` }}>{hhmm(h)}</span>)}</div>
        </div>
        <button type="button" className={live ? 'dh-back off' : 'dh-back'} disabled={live} onClick={back}>Back to live</button>
      </div>
    </section>
  )
}
