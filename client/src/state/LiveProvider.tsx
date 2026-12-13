import { useEffect, useRef, useState, type ReactNode } from 'react'
import { initial, SAMPLE_MS, step, type LiveEvent, type Telemetry } from '../data/telemetry'
import { LiveContext } from './live'

/**
 * Runs the simulated feed. Samples every 5 s like a real monitoring gateway;
 * when the tab was in the background it catches up in 5 s steps, so energy
 * totals stay right however long you were away.
 */
export default function LiveProvider({ children, onEvent }: { children: ReactNode; onEvent: (e: LiveEvent, clock: number) => void }) {
  const [s, setS] = useState<Telemetry>(() => initial(Date.now()))
  const cur = useRef(s)
  const emit = useRef(onEvent)
  useEffect(() => { emit.current = onEvent }, [onEvent])

  useEffect(() => {
    const tick = () => {
      const now = Date.now()
      let x = cur.current
      let left = Math.min((now - x.at) / 1000, 6 * 3600)
      const evs: [LiveEvent, number][] = []
      while (left > 0.5) {
        const dt = Math.min(SAMPLE_MS / 1000, left)
        const r = step(x, dt, now)
        x = r.next; left -= dt
        r.events.forEach((e) => evs.push([e, x.t]))
      }
      cur.current = x
      setS(x)
      // After a long absence, only the latest few events are worth surfacing.
      evs.slice(-3).forEach(([e, t]) => emit.current(e, t))
    }
    const id = window.setInterval(tick, SAMPLE_MS)
    const vis = () => { if (document.visibilityState === 'visible') tick() }
    document.addEventListener('visibilitychange', vis)
    return () => { window.clearInterval(id); document.removeEventListener('visibilitychange', vis) }
  }, [])

  return <LiveContext.Provider value={s}>{children}</LiveContext.Provider>
}
