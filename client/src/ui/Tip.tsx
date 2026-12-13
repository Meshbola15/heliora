import { useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

type Props = { content: ReactNode; children: ReactNode; side?: 'top' | 'bottom' | 'right'; delay?: number; block?: boolean; disabled?: boolean }

/** Hover/focus tooltip. Wraps its child in an inline element. */
export default function Tip({ content, children, side = 'top', delay = 250, block = false, disabled = false }: Props) {
  const [at, setAt] = useState<{ x: number; y: number } | null>(null)
  const ref = useRef<HTMLSpanElement>(null)
  const timer = useRef(0)
  const show = () => {
    if (disabled) return
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => {
      const r = ref.current?.getBoundingClientRect()
      if (r) setAt(side === 'right' ? { x: r.right, y: r.top + r.height / 2 } : { x: r.left + r.width / 2, y: side === 'top' ? r.top : r.bottom })
    }, delay)
  }
  const hide = () => { window.clearTimeout(timer.current); setAt(null) }
  return (
    <span ref={ref} onMouseEnter={show} onMouseLeave={hide} onFocus={show} onBlur={hide} style={{ display: block ? 'block' : 'inline-flex' }}>
      {children}
      {at && createPortal(
        <div className="hx-tip" role="tooltip" style={{ left: at.x, top: at.y, transform: side === 'right' ? 'translate(10px, -50%)' : side === 'top' ? 'translate(-50%, calc(-100% - 8px))' : 'translate(-50%, 8px)' }}>
          {content}
        </div>,
        document.body,
      )}
    </span>
  )
}
