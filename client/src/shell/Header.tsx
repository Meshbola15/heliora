import { useEffect, useState, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { AlertTriangle, Bell, Check, CheckCheck, ChevronDown, Cpu, Keyboard, LogOut, Monitor, MonitorSmartphone, Moon, Receipt, Search, Settings2, Sun, UserRound, Users } from 'lucide-react'
import { ORG, SITES } from '../data/org'
import { ago, useAuth, useMe } from '../state/auth'
import { useLive } from '../state/live'
import { clock, secondsSince } from '../data/telemetry'
import { useApp, type Notice, type NoticeKind } from '../state/context'
import Popover from '../ui/Popover'
import Seg from '../ui/Seg'
import Tip from '../ui/Tip'
import { Empty } from '../ui/Layout'
import { useTicker } from '../ui/hooks'
import { useTheme, type ThemePref } from '../state/theme'

const KIND_ICON: Record<NoticeKind, typeof Bell> = { alert: AlertTriangle, billing: Receipt, system: Cpu, team: Users }

function useScrolled() {
  const [on, setOn] = useState(() => window.scrollY > 8)
  useEffect(() => {
    const f = () => setOn(window.scrollY > 8)
    window.addEventListener('scroll', f, { passive: true })
    return () => window.removeEventListener('scroll', f)
  }, [])
  return on
}

export function Logo() {
  return (
    <span style={{ width: 46, height: 46, borderRadius: '50%', background: '#1FE88A', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flex: 'none' }}>
      <svg width="26" height="26" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M5 16.5a7 7 0 0 1 14 0z" fill="#0A0A0A" /><path d="M3 19.5h18M12 4.5v2.6M5.3 7.6l1.8 1.8M18.7 7.6l-1.8 1.8" stroke="#0A0A0A" strokeWidth="2" strokeLinecap="round" /></svg>
    </span>
  )
}

function SiteSwitcher() {
  const { siteId, setSiteId, toast } = useApp()
  const site = SITES.find((s) => s.id === siteId) ?? SITES[0]
  return (
    <Popover
      align="start"
      width={330}
      label="Switch site"
      trigger={(p) => (
        <button {...p} type="button" className="navp hx-site">
          <span className="hx-site-dot"><i className={site.status} /></span>
          <b>{site.name}</b><span className="m">{ORG.name}</span>
          <ChevronDown size={16} />
        </button>
      )}
    >
      {(close) => (
        <>
          <div className="hx-label">{ORG.name} · {SITES.length} sites</div>
          {SITES.map((s) => (
            <button key={s.id} type="button" role="menuitem" className="hx-mi" style={{ alignItems: 'flex-start', padding: '10px 12px' }}
              onClick={() => { close(); if (s.id !== siteId) { setSiteId(s.id); toast({ title: `Switched to ${s.name}`, sub: s.status === 'live' ? s.capacity : s.note }) } }}>
              <span className="hx-site-dot" style={{ width: 26, height: 26 }}><i className={s.status} /></span>
              <span style={{ flex: 1, minWidth: 0, whiteSpace: 'normal' }}>
                <span style={{ display: 'block' }}>{s.name}</span>
                <span style={{ display: 'block', fontSize: 13, color: 'var(--n-6b)' }}>{s.code} · {s.status === 'live' ? s.capacity : s.status === 'commissioning' ? 'Commissioning' : 'Planned'}</span>
              </span>
              {s.id === siteId && <Check size={16} style={{ marginTop: 4, color: 'var(--n-0a)' }} />}
            </button>
          ))}
        </>
      )}
    </Popover>
  )
}

function Live() {
  useTicker()
  const L = useLive()
  const s = secondsSince(L.at)
  // A sample is due every 5 s; past 12 s without one, say so rather than pretend.
  const late = s > 12
  return (
    <span className="mini hx-livechip" title={`Site time ${clock(L.t, true)} · telemetry every 5 seconds`}>
      <span className={late ? 'ldot' : 'ldot hx-live'} style={late ? { background: '#D97706' } : undefined} />
      <span className="tnum">{late ? `Delayed · ${s}s` : s < 2 ? 'Live · just now' : `Live · ${s}s ago`}</span>
    </span>
  )
}

function Notifications() {
  const { notices, markRead, markAllRead, openAlerts, activity } = useApp()
  const [tab, setTab] = useState<'all' | 'alert' | 'unread' | 'log'>('all')
  const navigate = useNavigate()
  const unread = notices.filter((n) => !n.read).length
  const list = notices.filter((n) => (tab === 'all' ? true : tab === 'alert' ? n.kind === 'alert' : !n.read))
  const open = (n: Notice, close: () => void) => { markRead(n.id); close(); navigate(n.to, { viewTransition: true }) }
  return (
    <Popover
      width={420}
      role="dialog"
      label="Notifications"
      trigger={(p) => (
        <button {...p} type="button" className="circ" style={{ border: 0, cursor: 'pointer' }} aria-label={`Notifications, ${unread} unread, ${openAlerts} open alerts`}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15z" /><path d="M10 20.5a2 2 0 0 0 4 0" /></svg>
          {unread > 0 ? <span key={unread} className="hx-count">{unread}</span> : openAlerts > 0 && <span className="badge" />}
        </button>
      )}
    >
      {(close) => (
        <div className="hx-ntf">
          <div className="hx-ntf-head">
            <div>
              <div className="t">Notifications</div>
              <div className="s">{openAlerts} open alert{openAlerts === 1 ? '' : 's'} · {unread} unread</div>
            </div>
            <button type="button" className="lnk" onClick={markAllRead} disabled={unread === 0} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, textDecoration: 'none', opacity: unread === 0 ? 0.4 : 1 }}>
              <CheckCheck size={15} />Mark all read
            </button>
          </div>
          <Seg className="hx-ntf-tabs" label="Filter notifications" value={tab} onChange={setTab}
            options={[{ value: 'all', label: 'All' }, { value: 'alert', label: 'Alerts' }, { value: 'unread', label: `Unread${unread ? ` · ${unread}` : ''}` }, { value: 'log', label: 'Activity' }]} />
          {tab === 'log' ? (
            <div className="hx-ntf-list" aria-live="polite">
              {activity.map((a) => (
                <button key={a.id} type="button" className="hx-mi hx-ntf-item hx-log" onClick={() => { close(); navigate(a.to, { viewTransition: true }) }}>
                  <span className="hx-log-time tnum">{a.time}</span>
                  <span className="hx-ntf-txt">
                    <span className="hx-ntf-title">{a.title}</span>
                    <span className="hx-ntf-body">{a.body}</span>
                    <span className="hx-ntf-time">{a.source}</span>
                  </span>
                </button>
              ))}
            </div>
          ) : (
          <div className="hx-ntf-list">
            {list.length === 0 && <Empty icon={<CheckCheck size={20} />} title="You’re all caught up" body="New alerts from Westgate Depot will show up here." />}
            {list.map((n) => {
              const Icon = n.kind === 'alert' && !n.open ? Check : KIND_ICON[n.kind]
              return (
                <button key={n.id} type="button" className={`hx-mi hx-ntf-item ${n.read ? '' : 'unread'}`} onClick={() => open(n, close)}>
                  <span className={`hx-ntf-ico ${n.kind === 'alert' && !n.open ? 'resolved' : n.kind}`}><Icon size={16} /></span>
                  <span className="hx-ntf-txt">
                    <span className="hx-ntf-title">{n.title}</span>
                    <span className="hx-ntf-body">{n.body}</span>
                    <span className="hx-ntf-time">{n.time}{n.kind === 'alert' ? (n.open ? ' · Open' : ' · Resolved') : ''}</span>
                  </span>
                </button>
              )
            })}
          </div>
          )}
          <div className="hx-ntf-foot">
            <Link to="/settings#alerts" viewTransition onClick={close} className="hx-mi" style={{ width: 'auto', minHeight: 36 }}><Settings2 size={15} />Alert rules</Link>
            <span style={{ fontSize: 12.5, color: 'var(--n-9a)', paddingRight: 10 }}>Emails go to 3 people</span>
          </div>
        </div>
      )}
    </Popover>
  )
}

function ThemeSwitch() {
  const { theme, toggle } = useTheme()
  const next = theme === 'dark' ? 'light' : 'dark'
  return (
    <Tip content={`Switch to ${next} theme`} side="bottom">
      <button type="button" className="circ hx-theme-btn" style={{ border: 0, cursor: 'pointer' }} aria-label={`Switch to ${next} theme`} onClick={toggle}>
        <Sun size={19} strokeWidth={1.7} className={theme === 'light' ? 'on' : ''} aria-hidden="true" />
        <Moon size={18} strokeWidth={1.7} className={theme === 'dark' ? 'on' : ''} aria-hidden="true" />
      </button>
    </Tip>
  )
}

const THEME_OPTS: { value: ThemePref; label: ReactNode; aria: string }[] = [
  { value: 'light', label: <Sun size={15} />, aria: 'Light theme' },
  { value: 'dark', label: <Moon size={15} />, aria: 'Dark theme' },
  { value: 'system', label: <Monitor size={15} />, aria: 'Match system theme' },
]

function Account() {
  const { pref, setPref } = useTheme()
  const navigate = useNavigate()
  const { setPaletteOpen } = useApp()
  const { signOut, since } = useAuth()
  const ME = useMe()
  // The frame's guard sends a signed-out visitor to /signed-out.
  const out = (all: boolean) => signOut(all ? 'all-devices' : 'manual')
  return (
    <Popover
      width={280}
      label="Account"
      trigger={(p) => <button {...p} type="button" className="hx-avatar" aria-label={`Account: ${ME.name}`}>{ME.initials}</button>}
    >
      {(close) => (
        <>
          <div style={{ padding: '12px 12px 10px' }}>
            <div style={{ fontSize: 16 }}>{ME.name}</div>
            <div style={{ fontSize: 13.5, color: 'var(--n-6b)' }}>{ME.title} · {ORG.name}</div>
            <div style={{ fontSize: 13, color: 'var(--n-9a)', marginTop: 2 }}>{ME.email}</div>
            {since && <div style={{ fontSize: 12.5, color: 'var(--n-9a)', marginTop: 8, display: 'flex', alignItems: 'center', gap: 6 }}><span className="ldot" style={{ width: 6, height: 6 }} />{ME.access} · signed in {ago(since)} on this device</div>}
          </div>
          <div className="hx-sep" />
          <button type="button" role="menuitem" className="hx-mi" onClick={() => { close(); navigate('/settings#team', { viewTransition: true }) }}><UserRound size={16} />Profile and team</button>
          <button type="button" role="menuitem" className="hx-mi" onClick={() => { close(); setPaletteOpen(true) }}><Search size={16} />Command menu<span className="hx-kbd">⌘K</span></button>
          <button type="button" role="menuitem" className="hx-mi" onClick={() => { close(); window.dispatchEvent(new Event('hx:shortcuts')) }}><Keyboard size={16} />Keyboard shortcuts<span className="hx-kbd">?</span></button>
          <div className="hx-sep" />
          <div className="hx-theme-row">
            <span>Theme</span>
            <Seg role="radiogroup" label="Theme" value={pref} onChange={setPref} options={THEME_OPTS} className="hx-theme-seg" />
          </div>
          <div className="hx-sep" />
          <button type="button" role="menuitem" className="hx-mi" onClick={() => { close(); out(false) }}><LogOut size={16} />Sign out</button>
          <button type="button" role="menuitem" className="hx-mi" onClick={() => { close(); out(true) }}><MonitorSmartphone size={16} />Sign out of all devices</button>
        </>
      )}
    </Popover>
  )
}

export default function Header() {
  const { siteId, setPaletteOpen } = useApp()
  const live = (SITES.find((s) => s.id === siteId) ?? SITES[0]).status === 'live'
  const scrolled = useScrolled()
  return (
    <header className={scrolled ? 'hx-head scrolled' : 'hx-head'}>
      <div className="hx-head-l">
        <Link to="/overview" viewTransition aria-label="Heliora home" style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <Logo />
          <span className="hx-wordmark" style={{ fontSize: 27, fontWeight: 400, letterSpacing: '-0.03em' }}>Heliora</span>
        </Link>
        <span style={{ width: 8 }} />
        <SiteSwitcher />
      </div>
      <div className="hx-head-r">
        {live && <Live />}
        <Tip content="Search pages, strings and actions" side="bottom">
          <button type="button" className="circ" style={{ border: 0, cursor: 'pointer' }} aria-label="Search (Command K)" onClick={() => setPaletteOpen(true)}>
            <Search size={19} strokeWidth={1.7} />
            <span className="hx-kbd-hint">⌘K</span>
          </button>
        </Tip>
        <ThemeSwitch />
        <Notifications />
        <Account />
      </div>
    </header>
  )
}
