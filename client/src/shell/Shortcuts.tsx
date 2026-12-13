import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router-dom'
import { X } from 'lucide-react'
import { NAV } from './nav'
import { useApp } from '../state/context'

/** G then a letter, as listed in NAV (e.g. "G O"). */
const GO: Record<string, string> = Object.fromEntries(NAV.map((n) => [n.key.split(' ')[1].toLowerCase(), n.to]))

const typing = (t: EventTarget | null) =>
  t instanceof HTMLElement && (t.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName))

const GENERAL: [string, string][] = [['⌘ K', 'Search pages, strings and actions'], ['?', 'Show this list'], ['Esc', 'Close menus and dialogs'], ['/', 'Focus the search box on this page']]

/** Global keyboard shortcuts and their help sheet. */
export default function Shortcuts() {
  const navigate = useNavigate()
  const { paletteOpen } = useApp()
  const [open, setOpen] = useState(false)
  const [armed, setArmed] = useState(false)
  const timer = useRef(0)

  useEffect(() => {
    const show = () => setOpen(true)
    window.addEventListener('hx:shortcuts', show)
    return () => window.removeEventListener('hx:shortcuts', show)
  }, [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || typing(e.target) || paletteOpen) return
      if (e.key === 'Escape' && open) { setOpen(false); return }
      if (e.key === '?') { e.preventDefault(); setOpen((o) => !o); return }
      if (e.key === '/') {
        const box = document.querySelector<HTMLInputElement>('.hx-main input[type="search"], .hx-main .srch input, .hx-main input[placeholder^="Search"], .hx-main input[placeholder^="Find"]')
        if (box) { e.preventDefault(); box.focus(); box.select() }
        return
      }
      if (armed) {
        window.clearTimeout(timer.current); setArmed(false)
        const to = GO[e.key.toLowerCase()]
        if (to) { e.preventDefault(); setOpen(false); navigate(to, { viewTransition: true }) }
        return
      }
      if (e.key.toLowerCase() === 'g') {
        setArmed(true)
        timer.current = window.setTimeout(() => setArmed(false), 1200)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [armed, open, paletteOpen, navigate])

  return createPortal(
    <>
      {armed && <div className="hx-chord" role="status">G <span>then</span> {NAV.map((n) => n.key.split(' ')[1]).join(' · ')}</div>}
      {open && (
        <div className="hx-cmdk-veil" onMouseDown={() => setOpen(false)}>
          <div className="hx-keys" role="dialog" aria-modal="true" aria-label="Keyboard shortcuts" onMouseDown={(e) => e.stopPropagation()}>
            <div className="hx-keys-h">
              <span>Keyboard shortcuts</span>
              <button type="button" className="hx-dots" onClick={() => setOpen(false)} aria-label="Close" autoFocus><X size={16} /></button>
            </div>
            <div className="hx-keys-grid">
              <div>
                <div className="hx-label">Go to</div>
                {NAV.map((n) => <div key={n.to} className="hx-keys-row"><span>{n.label}</span><span>{n.key.split(' ').map((k) => <kbd key={k}>{k}</kbd>)}</span></div>)}
              </div>
              <div>
                <div className="hx-label">General</div>
                {GENERAL.map(([k, l]) => <div key={k} className="hx-keys-row"><span>{l}</span><span>{k.split(' ').map((x) => <kbd key={x}>{x}</kbd>)}</span></div>)}
              </div>
            </div>
          </div>
        </div>
      )}
    </>,
    document.body,
  )
}
