import { useCountUp } from './hooks'

type Props = { value: number; decimals?: number; prefix?: string; duration?: number; locale?: boolean }

/** A number that counts up to its value on mount and when it changes. */
export default function CountUp({ value, decimals = 0, prefix = '', duration, locale = true }: Props) {
  const v = useCountUp(value, duration)
  const s = locale
    ? v.toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals })
    : v.toFixed(decimals)
  return <span className="tnum">{prefix}{s}</span>
}
