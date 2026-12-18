import { useEffect, useRef, useState } from 'react'
import { useCountUp } from './hooks'

type Props = { value: number; decimals?: number; prefix?: string; duration?: number; locale?: boolean }

/** A number that counts up to its value when it is first seen, and whenever it changes. */
export default function CountUp({ value, decimals = 0, prefix = '', duration, locale = true }: Props) {
  const ref = useRef<HTMLSpanElement>(null)
  const [seen, setSeen] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  useEffect(() => {
    if (seen || !ref.current) return
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) setSeen(true) })
    io.observe(ref.current)
    return () => io.disconnect()
  }, [seen])
  const v = useCountUp(seen ? value : 0, duration)
  const s = locale
    ? v.toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals })
    : v.toFixed(decimals)
  return <span ref={ref} className="tnum">{prefix}{s}</span>
}
