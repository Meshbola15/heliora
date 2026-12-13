import { useLayoutEffect, useRef, type CSSProperties, type ReactNode } from 'react'

type Opt<T extends string | number> = { value: T; label: ReactNode; aria?: string }
type Props<T extends string | number> = {
  options: Opt<T>[]
  value: T
  onChange: (v: T) => void
  label: string
  /** 'radiogroup' for settings, 'tablist' for switching views. */
  role?: 'radiogroup' | 'tablist'
  className?: string
  style?: CSSProperties
}

/** The design's segmented control (.seg/.segb) with a thumb that slides between options. */
export default function Seg<T extends string | number>({ options, value, onChange, label, role = 'tablist', className, style }: Props<T>) {
  const box = useRef<HTMLDivElement>(null)
  const thumb = useRef<HTMLSpanElement>(null)
  useLayoutEffect(() => {
    const b = box.current, t = thumb.current
    const on = b?.querySelector<HTMLElement>('.segb.on')
    if (!b || !t || !on) return
    t.style.width = `${on.offsetWidth}px`
    t.style.transform = `translateX(${on.offsetLeft}px)`
  })
  const item = role === 'tablist' ? 'tab' : 'radio'
  return (
    <div ref={box} className={`seg hx-seg ${className ?? ''}`} role={role} aria-label={label} style={style}>
      <span ref={thumb} className="hx-thumb" aria-hidden="true" />
      {options.map((o) => {
        const on = o.value === value
        return (
          <button key={String(o.value)} type="button" role={item} className={on ? 'segb on' : 'segb'} aria-label={o.aria}
            {...(item === 'tab' ? { 'aria-selected': on } : { 'aria-checked': on })} onClick={() => onChange(o.value)}>
            {o.label}
          </button>
        )
      })}
    </div>
  )
}
