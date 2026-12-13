import { useEffect, useRef, useState } from 'react'

const reduced = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** Animates a number from 0 (or its previous value) to `target`. */
export function useCountUp(target: number, duration = 900): number {
  const [v, setV] = useState(() => (reduced() ? target : 0))
  const from = useRef(reduced() ? target : 0)
  useEffect(() => {
    if (reduced()) { from.current = target; const r = requestAnimationFrame(() => setV(target)); return () => cancelAnimationFrame(r) }
    const start = performance.now()
    const a = from.current
    let raf = 0
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration)
      const e = 1 - Math.pow(1 - t, 4)
      setV(a + (target - a) * e)
      if (t < 1) raf = requestAnimationFrame(tick)
      else from.current = target
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [target, duration])
  return v
}

const seen = new Set<string>()

/**
 * Simulates the first fetch of a page's data: returns `false` for a short
 * moment the first time a page is opened in a session, so pages can show
 * their skeleton state. Later visits are instant, as if cached.
 */
export function usePageReady(key: string, ms = 650): boolean {
  const [ready, setReady] = useState(() => seen.has(key) || reduced())
  useEffect(() => {
    if (ready) { seen.add(key); return }
    const t = window.setTimeout(() => { seen.add(key); setReady(true) }, ms)
    return () => window.clearTimeout(t)
  }, [key, ms, ready])
  return ready
}

/** Seconds since mount, ticking every second — for "updated 12 s ago". */
export function useTicker(intervalMs = 1000): number {
  const [n, setN] = useState(0)
  useEffect(() => {
    const t = window.setInterval(() => setN((x) => x + 1), intervalMs)
    return () => window.clearInterval(t)
  }, [intervalMs])
  return n
}

/** Tracks a CSS media query. */
export function useMedia(query: string): boolean {
  const [m, setM] = useState(() => typeof window !== 'undefined' && window.matchMedia(query).matches)
  useEffect(() => {
    const mq = window.matchMedia(query)
    const on = () => setM(mq.matches)
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [query])
  return m
}

type RunOpts = { ms?: number; fail?: boolean }

/**
 * Runs a simulated network action: `pending` is true while it is in flight,
 * then it resolves or rejects. Lets buttons show a real in-progress state
 * and a real failure path instead of completing instantly.
 */
export function usePending(): [boolean, (opts?: RunOpts) => Promise<void>] {
  const [pending, setPending] = useState(false)
  const run = (opts: RunOpts = {}) => {
    setPending(true)
    return new Promise<void>((resolve, reject) => {
      window.setTimeout(() => {
        setPending(false)
        if (opts.fail) reject(new Error('failed'))
        else resolve()
      }, opts.ms ?? 900)
    })
  }
  return [pending, run]
}

const failed = new Set<string>()

/**
 * True only the first time it is asked about a given external system in a
 * session. Lets each integration (scheduler, ticketing, archive) show its
 * failure-and-retry path once, instead of on every page that uses it.
 */
export function failOnce(system: string): boolean {
  if (failed.has(system)) return false
  failed.add(system)
  return true
}
