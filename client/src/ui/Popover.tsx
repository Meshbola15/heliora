import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode, type Ref } from 'react'
import { createPortal } from 'react-dom'

type TriggerProps = {
  ref: Ref<HTMLButtonElement>
  onClick: () => void
  'aria-expanded': boolean
  'aria-haspopup': 'menu' | 'dialog'
  'aria-controls': string
}

type Props = {
  trigger: (p: TriggerProps, open: boolean) => ReactNode
  children: (close: () => void) => ReactNode
  align?: 'start' | 'end'
  width?: number
  role?: 'menu' | 'dialog'
  label?: string
}

/**
 * Anchored popover rendered in a portal, so it is never clipped by
 * scrolling tables. Closes on outside click, Escape, scroll and resize.
 * Arrow keys move between `.hx-mi` elements inside it.
 */
export default function Popover({ trigger, children, align = 'end', width, role = 'menu', label }: Props) {
  const [open, setOpen] = useState(false)
  const [pos, setPos] = useState<CSSProperties>({})
  const btn = useRef<HTMLButtonElement>(null)
  const pop = useRef<HTMLDivElement>(null)
  const id = useId()
  const close = useCallback(() => setOpen(false), [])

  useLayoutEffect(() => {
    if (!open || !btn.current) return
    const r = btn.current.getBoundingClientRect()
    const w = width ?? 220
    const below = window.innerHeight - r.bottom > 320 || r.top < 320
    const left = align === 'end' ? Math.max(8, r.right - w) : Math.min(r.left, window.innerWidth - w - 8)
    setPos({
      position: 'fixed', left, width: w,
      ...(below ? { top: r.bottom + 6 } : { bottom: window.innerHeight - r.top + 6 }),
      ['--origin' as string]: `${below ? 'top' : 'bottom'} ${align === 'end' ? 'right' : 'left'}`,
    })
  }, [open, align, width])

  useEffect(() => {
    if (!open) return
    const first = pop.current?.querySelector<HTMLElement>('.hx-mi:not(:disabled), input, button')
    first?.focus({ preventScroll: true })
    const onDown = (e: MouseEvent) => {
      const t = e.target as Node
      if (!pop.current?.contains(t) && !btn.current?.contains(t)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.preventDefault(); setOpen(false); btn.current?.focus(); return }
      if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return
      const items = Array.from(pop.current?.querySelectorAll<HTMLElement>('.hx-mi:not(:disabled)') ?? [])
      if (!items.length) return
      e.preventDefault()
      const i = items.indexOf(document.activeElement as HTMLElement)
      const n = e.key === 'ArrowDown' ? (i + 1) % items.length : (i - 1 + items.length) % items.length
      items[n].focus()
    }
    const onScroll = (e: Event) => { if (!pop.current?.contains(e.target as Node)) setOpen(false) }
    const onResize = () => setOpen(false)
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    window.addEventListener('scroll', onScroll, true)
    window.addEventListener('resize', onResize)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
      window.removeEventListener('scroll', onScroll, true)
      window.removeEventListener('resize', onResize)
    }
  }, [open])

  return (
    <>
      {trigger({ ref: btn, onClick: () => setOpen((o) => !o), 'aria-expanded': open, 'aria-haspopup': role, 'aria-controls': id }, open)}
      {open && createPortal(
        <div ref={pop} id={id} className="hx-pop" role={role} aria-label={label} style={pos}>
          {children(close)}
        </div>,
        document.body,
      )}
    </>
  )
}
