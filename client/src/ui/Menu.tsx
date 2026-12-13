import type { ReactNode } from 'react'
import { MoreHorizontal } from 'lucide-react'
import Popover from './Popover'

export type MenuEntry =
  | { label: string; icon?: ReactNode; onSelect: () => void; danger?: boolean; disabled?: boolean; kbd?: string }
  | { heading: string }
  | 'sep'

type Props = {
  items: MenuEntry[]
  /** Accessible name of the trigger, e.g. "Actions for S-07". */
  label: string
  /** Custom trigger content; defaults to a "⋯" icon button. */
  children?: ReactNode
  className?: string
  align?: 'start' | 'end'
  width?: number
}

/** Dropdown / contextual menu. */
export default function Menu({ items, label, children, className, align = 'end', width }: Props) {
  return (
    <Popover
      align={align}
      width={width}
      label={label}
      trigger={(p) => (
        <button {...p} type="button" aria-label={children ? undefined : label} className={className ?? 'hx-dots'}>
          {children ?? <MoreHorizontal size={16} />}
        </button>
      )}
    >
      {(close) => items.map((it, i) => {
        if (it === 'sep') return <div key={i} className="hx-sep" role="separator" />
        if ('heading' in it) return <div key={i} className="hx-label">{it.heading}</div>
        return (
          <button
            key={i}
            type="button"
            role="menuitem"
            disabled={it.disabled}
            className={it.danger ? 'hx-mi danger' : 'hx-mi'}
            onClick={() => { close(); it.onSelect() }}
          >
            {it.icon}
            <span>{it.label}</span>
            {it.kbd && <span className="hx-kbd">{it.kbd}</span>}
          </button>
        )
      })}
    </Popover>
  )
}
