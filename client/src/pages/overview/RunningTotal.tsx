import { useId, useMemo, useState, type PointerEvent } from 'react'
import { hhmm } from '../../data/day'

type Props = { points: [number, number][]; from: number; to: number; now: number; color: string; endLabel: string; label: string }

/** Monotone cubic through the points: smooth, and a running total never dips. */
function curve(p: [number, number][]) {
  const d = p.slice(1).map(([x, y], i) => (y - p[i][1]) / (x - p[i][0]))
  const s = p.map((_, i) => (i === 0 ? d[0] : i === d.length ? d[i - 1] : d[i - 1] * d[i] <= 0 ? 0 : (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i])))
  return (x: number) => {
    let i = 0
    while (i < d.length - 1 && x > p[i + 1][0]) i++
    const h = p[i + 1][0] - p[i][0], k = Math.min(1, Math.max(0, (x - p[i][0]) / h))
    const a = 1 - k
    return p[i][1] * a * a * (1 + 2 * k) + p[i + 1][1] * k * k * (3 - 2 * k) + h * s[i] * k * a * a - h * s[i + 1] * k * k * a
  }
}

/** A running total through the day. Move along it to read the total at any time. */
export default function RunningTotal({ points, from, to, now, color, endLabel, label }: Props) {
  const [at, setAt] = useState<number | null>(null)
  const id = useId()
  const f = useMemo(() => curve(points), [points])
  const max = points[points.length - 1][1] * 1.16
  const X = (t: number) => ((t - from) / (to - from)) * 100
  const Y = (v: number) => 100 - (v / max) * 97
  const path = useMemo(() => Array.from({ length: 121 }, (_, i) => {
    const t = from + ((to - from) * i) / 120
    return `${i ? 'L' : 'M'}${(i / 1.2).toFixed(2)} ${(100 - (f(t) / max) * 97).toFixed(2)}`
  }).join(' '), [f, from, to, max])
  const nowT = Math.min(to, now)
  const t = at ?? nowT
  const move = (e: PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    setAt(from + Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)) * (to - from))
  }
  return (
    <div className="rt" role="img" aria-label={label} onPointerMove={move} onPointerLeave={() => setAt(null)}>
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <defs><clipPath id={id}><rect x="-2" y="-10" width={X(nowT) + 2} height="120" /></clipPath></defs>
        <path d={path} className="rt-ahead" vectorEffect="non-scaling-stroke" />
        <g className="rt-draw"><g clipPath={`url(#${id})`}>
          <path d={`${path} L100 100 L0 100 Z`} fill={color} opacity=".1" />
          <path d={path} fill="none" stroke={color} strokeWidth="2.4" vectorEffect="non-scaling-stroke" />
        </g></g>
      </svg>
      <span className="rt-end">{endLabel}</span>
      <span className="rt-rule" style={{ left: `${X(t)}%` }} />
      <span className="rt-pin" style={{ left: `${X(t)}%`, top: `${Y(f(t))}%` }}><i className="hx-pop-in" style={{ borderColor: t > nowT + 0.02 ? 'var(--n-8a)' : color }} /></span>
      {at !== null && (
        <span className={X(at) > 70 ? 'rt-tip l' : 'rt-tip'} style={{ left: `${X(at)}%`, top: `${Y(f(at))}%` }}>
          <small>{hhmm(at)}{at > nowT ? ' · forecast' : ''}</small>{Math.round(f(at))} kWh
        </span>
      )}
    </div>
  )
}
