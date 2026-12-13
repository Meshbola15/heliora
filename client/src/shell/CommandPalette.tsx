import { useEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router-dom'
import { ArrowRight, CalendarCheck, CornerDownLeft, FileDown, Moon, Search, Sun, UserPlus, Waypoints } from 'lucide-react'
import { useTheme } from '../state/theme'
import { NAV } from './nav'
import { CLEANING_DAY, SOILED, useApp } from '../state/context'
import { CONTRACTOR } from '../data/org'

const STRINGS: [string, string, string][] = [
  ['S-01', 'South roof', 'INV-A'], ['S-02', 'South roof', 'INV-A'], ['S-03', 'South roof', 'INV-A'],
  ['S-04', 'South roof', 'INV-B'], ['S-05', 'South roof', 'INV-B'], ['S-06', 'West roof', 'INV-B'],
  ['S-07', 'Annex roof', 'INV-C'], ['S-08', 'Annex roof', 'INV-C'], ['S-09', 'East roof', 'INV-C'],
  ['S-10', 'West roof', 'INV-D'], ['S-11', 'West roof', 'INV-D'], ['S-12', 'West roof', 'INV-D'],
]

type Cmd = { id: string; group: 'Pages' | 'Strings' | 'Actions'; label: string; hint: string; icon: ReactNode; run: () => void; terms: string }

export default function CommandPalette() {
  const { paletteOpen: open, setPaletteOpen, book, booked, toast } = useApp()
  const { theme, toggle } = useTheme()
  const navigate = useNavigate()
  const [q, setQ] = useState('')
  const [idx, setIdx] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)
  const listRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setPaletteOpen(!open) }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, setPaletteOpen])

  const close = () => { setPaletteOpen(false); setQ(''); setIdx(0) }
  const go = (to: string) => { close(); navigate(to, { viewTransition: true }) }

  const cmds = useMemo<Cmd[]>(() => {
    const pending = SOILED.filter((s) => !booked[s])
    const pages: Cmd[] = NAV.map((n) => {
      const Icon = n.icon
      return { id: n.to, group: 'Pages', label: n.label, hint: n.hint, icon: <Icon size={16} />, run: () => go(n.to), terms: `${n.label} ${n.hint}` }
    })
    const strings: Cmd[] = STRINGS.map(([id, roof, inv]) => ({
      id, group: 'Strings', label: id, hint: `${roof} · ${inv}${(SOILED as readonly string[]).includes(id) ? (booked[id] ? ' · cleaning booked' : ' · soiling likely') : ''}`,
      icon: <Waypoints size={16} />, run: () => go(`/strings?s=${id}`), terms: `${id} ${id.replace('-', '')} ${roof} ${inv} string`,
    }))
    const actions: Cmd[] = [
      ...(pending.length ? [{
        id: 'book', group: 'Actions' as const, label: `Book cleaning for ${pending.join(' and ')}`, hint: `${CONTRACTOR.company} · ${CLEANING_DAY}`, icon: <CalendarCheck size={16} />,
        run: () => { close(); book([...pending]); toast({ title: `Cleaning booked for ${CLEANING_DAY}`, sub: `${pending.join(', ')} · ${CONTRACTOR.tech}, ${CONTRACTOR.company}`, tone: 'success' }) },
        terms: 'book cleaning clean soiling wash',
      }] : []),
      { id: 'report', group: 'Actions', label: 'Export today’s site report', hint: 'PDF · production, storage, alerts', icon: <FileDown size={16} />,
        run: () => { close(); toast({ title: 'Site report for 12 Dec is being prepared', sub: 'It will download when ready, usually under 10 seconds.' }) }, terms: 'export report pdf download day' },
      { id: 'stmt', group: 'Actions', label: 'Download November statement', hint: 'Billing · PDF', icon: <FileDown size={16} />,
        run: () => { close(); toast({ title: 'Downloading Northvale-WGD-2026-11.pdf', tone: 'success' }) }, terms: 'statement invoice bill november download' },
      { id: 'theme', group: 'Actions', label: theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme', hint: 'Appearance', icon: theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />,
        run: () => { close(); toggle() }, terms: 'theme dark light mode appearance night day' },
      { id: 'invite', group: 'Actions', label: 'Invite a teammate', hint: 'Settings · Team', icon: <UserPlus size={16} />, run: () => go('/settings#team'), terms: 'invite user team add member' },
    ]
    return [...pages, ...strings, ...actions]
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [booked, theme])

  const ql = q.trim().toLowerCase()
  const results = ql ? cmds.filter((c) => c.terms.toLowerCase().includes(ql) || c.label.toLowerCase().includes(ql)) : cmds.filter((c) => c.group !== 'Strings' || (SOILED as readonly string[]).includes(c.id))
  const sel = Math.min(idx, Math.max(0, results.length - 1))

  useEffect(() => { if (open) inputRef.current?.focus() }, [open])
  useEffect(() => {
    listRef.current?.querySelector<HTMLElement>(`[data-i="${sel}"]`)?.scrollIntoView({ block: 'nearest' })
  }, [sel])

  if (!open) return null
  const onKey = (e: ReactKeyboardEvent) => {
    if (e.key === 'Escape') { e.preventDefault(); close() }
    else if (e.key === 'ArrowDown') { e.preventDefault(); setIdx((sel + 1) % Math.max(1, results.length)) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setIdx((sel - 1 + results.length) % Math.max(1, results.length)) }
    else if (e.key === 'Enter') { e.preventDefault(); results[sel]?.run() }
  }

  let last = ''
  return createPortal(
    <div className="hx-cmdk-veil" onMouseDown={(e) => { if (e.target === e.currentTarget) close() }}>
      <div className="hx-cmdk" role="dialog" aria-modal="true" aria-label="Command menu" onKeyDown={onKey}>
        <div className="hx-cmdk-in">
          <Search size={18} />
          <input ref={inputRef} value={q} onChange={(e) => { setQ(e.target.value); setIdx(0) }} placeholder="Search pages, strings and actions…"
            role="combobox" aria-expanded="true" aria-controls="hx-cmdk-list" aria-activedescendant={results[sel] ? `cmd-${results[sel].id}` : undefined} />
          <span className="hx-kbd">Esc</span>
        </div>
        <div className="hx-cmdk-list" id="hx-cmdk-list" role="listbox" ref={listRef}>
          {results.length === 0 && (
            <div className="hx-empty" style={{ padding: '36px 24px' }}>
              <h3>No match for “{q}”</h3>
              <p>Try a page name, a string ID such as S-07, or an action like “book cleaning”.</p>
            </div>
          )}
          {results.map((c, i) => {
            const head = c.group !== last ? c.group : null
            last = c.group
            return (
              <div key={c.id}>
                {head && <div className="hx-label" style={{ padding: '12px 12px 6px' }}>{head}{!ql && head === 'Strings' ? ' · needing attention' : ''}</div>}
                <div id={`cmd-${c.id}`} data-i={i} role="option" aria-selected={i === sel} className={i === sel ? 'hx-cmdk-item on' : 'hx-cmdk-item'}
                  onMouseMove={() => { if (i !== sel) setIdx(i) }} onClick={() => c.run()}>
                  <span className="hx-cmdk-ico">{c.icon}</span>
                  <span className="hx-cmdk-label">{c.label}</span>
                  <span className="hx-cmdk-hint">{c.hint}</span>
                  {i === sel ? <CornerDownLeft size={14} className="hx-cmdk-enter" /> : <ArrowRight size={14} className="hx-cmdk-enter" style={{ opacity: 0 }} />}
                </div>
              </div>
            )
          })}
        </div>
        <div className="hx-cmdk-foot"><span><span className="hx-kbd">↑</span> <span className="hx-kbd">↓</span> to move</span><span><span className="hx-kbd">↵</span> to open</span></div>
      </div>
    </div>,
    document.body,
  )
}
