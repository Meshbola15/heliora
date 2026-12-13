import type { CSSProperties, ReactNode } from 'react'
import { AlertTriangle } from 'lucide-react'

/** Shimmering placeholder block. */
export function Sk({ w = '100%', h = 14, r, style }: { w?: number | string; h?: number | string; r?: number; style?: CSSProperties }) {
  return <div className="hx-sk" aria-hidden="true" style={{ width: w, height: h, borderRadius: r, ...style }} />
}

/** Placeholder for a card body while its data loads. */
export function CardSkeleton({ rows = 3, chart = 0 }: { rows?: number; chart?: number }) {
  return (
    <div aria-busy="true" aria-label="Loading" style={{ display: 'flex', flexDirection: 'column', gap: 12, marginTop: 18 }}>
      {chart > 0 && (
        <div style={{ display: 'flex', alignItems: 'flex-end', gap: 6, height: chart }}>
          {Array.from({ length: 16 }, (_, k) => <Sk key={k} h={`${28 + ((k * 37) % 64)}%`} r={6} style={{ flex: 1 }} />)}
        </div>
      )}
      {Array.from({ length: rows }, (_, k) => <Sk key={k} w={`${94 - ((k * 19) % 38)}%`} h={k === 0 && !chart ? 40 : 14} />)}
    </div>
  )
}

type EmptyProps = { icon?: ReactNode; title: string; body?: ReactNode; action?: ReactNode }

/** Empty state: says why there is nothing, and offers a way forward. */
export function Empty({ icon, title, body, action }: EmptyProps) {
  return (
    <div className="hx-empty">
      {icon && <div className="m">{icon}</div>}
      <h3>{title}</h3>
      {body && <p>{body}</p>}
      {action}
    </div>
  )
}

/** Inline error with an optional retry. */
export function ErrorNote({ children, onRetry }: { children: ReactNode; onRetry?: () => void }) {
  return (
    <div className="hx-err" role="alert">
      <AlertTriangle size={17} />
      <span style={{ flex: 1 }}>{children}</span>
      {onRetry && <button type="button" className="lnk" style={{ color: 'var(--red-ink-2)' }} onClick={onRetry}>Try again</button>}
    </div>
  )
}
