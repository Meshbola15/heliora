import { useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { Check, Loader2, Lock, Mail, RotateCcw, Trash2, UserCog } from 'lucide-react'
import { useApp } from '../state/context'
import { PEOPLE } from '../data/org'
import { useMe } from '../state/auth'
import type { Person } from '../data/org'
import { usePageReady, usePending } from '../ui/hooks'
import { CardSkeleton } from '../ui/Layout'
import Seg from '../ui/Seg'
import Menu from '../ui/Menu'
import './Settings.css'

type SwKey = 'low' | 'offline' | 'floor' | 'daily' | 'gridCharge' | 'export'
type Access = 'Viewer' | 'Editor'
type Member = Omit<Person, 'tone'> & { tone: Person['tone']; pending?: { at: string; by: string }; fresh?: boolean }

const SAVED_AT = '13:41'
const INVITED_AT = '13:42'

const ALERTS: [SwKey, string, string][] = [
  ['low', 'String below expected', 'When a string trails the others by 15% for two days in a row'],
  ['offline', 'Inverter offline', 'Within 10 minutes of losing contact'],
  ['floor', 'Battery at floor before 18:00', 'Means tonight will run on the grid'],
  ['daily', 'Daily report', 'Output, savings and alerts, sent at 19:00'],
]
const BATT: [SwKey, string, string][] = [
  ['gridCharge', 'Charge from the grid at night', 'Off: the battery only stores solar'],
  ['export', 'Export once the battery is full', 'On: surplus earns $0.07 per kWh'],
]
const TONES: Record<Person['tone'], [string, string]> = {
  night: ['var(--n-0a)', 'var(--n-ff)'],
  ember: ['var(--green-wash)', 'var(--green-ink)'],
  cell: ['var(--n-f0)', 'var(--n-2b)'],
  grid: ['var(--amber-wash)', 'var(--amber-ink)'],
}

interface Draft {
  name: string
  address: string
  imp: string
  exp: string
  closes: string
  cost: string
  sw: Record<SwKey, boolean>
}
const BASE: Draft = {
  name: 'Westgate Depot', address: '', imp: '0.21', exp: '0.07', closes: '31', cost: '168,000',
  sw: { low: true, offline: true, floor: false, daily: true, gridCharge: false, export: true },
}

const num = (s: string) => Number(s.replace(/,/g, '').trim())
function rateErr(s: string): string | null {
  if (!s.trim()) return 'Enter a rate'
  const n = num(s)
  if (Number.isNaN(n)) return 'Enter a number, like 0.21'
  if (n < 0) return 'A rate cannot be negative'
  if (n > 5) return 'That looks too high for $ per kWh'
  return null
}
function validate(d: Draft) {
  const e: Partial<Record<'name' | 'imp' | 'exp' | 'closes' | 'cost', string>> = {}
  if (!d.name.trim()) e.name = 'Site name is required'
  e.imp = rateErr(d.imp) ?? undefined
  e.exp = rateErr(d.exp) ?? undefined
  if (!d.closes.trim()) e.closes = 'Enter a day from 1 to 31'
  else {
    const n = num(d.closes)
    if (!Number.isInteger(n) || n < 1 || n > 31) e.closes = 'Enter a day from 1 to 31'
  }
  if (!d.cost.trim()) e.cost = 'Enter the system cost'
  else {
    const n = num(d.cost)
    if (Number.isNaN(n)) e.cost = 'Enter an amount'
    else if (n <= 0) e.cost = 'Cost must be above zero'
  }
  return e
}
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

function Fe({ msg }: { msg?: string }) {
  return msg ? <span className="se-err" role="alert">{msg}</span> : null
}

export default function Settings() {
  const ME = useMe()
  const ready = usePageReady('settings')
  const { floor, setFloor, toast } = useApp()
  const { hash } = useLocation()
  const [saved, setSaved] = useState<Draft>(BASE)
  const [savedFloor, setSavedFloor] = useState(floor)
  const [draft, setDraft] = useState<Draft>(BASE)
  const [lastSaved, setLastSaved] = useState<string | null>(null)
  const [saving, runSave] = usePending()
  const [flash, setFlash] = useState<SwKey | null>(null)

  const [members, setMembers] = useState<Member[]>(PEOPLE)
  const [inviting, setInviting] = useState(false)
  const [email, setEmail] = useState('')
  const [emailErr, setEmailErr] = useState('')
  const [access, setAccess] = useState<Access>('Viewer')
  const [sending, runInvite] = usePending()
  const [resendFailed, setResendFailed] = useState(false)

  useEffect(() => {
    if (!ready || !hash) return
    const el = document.getElementById(hash.slice(1))
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [ready, hash])

  const errs = validate(draft)
  const errCount = Object.values(errs).filter(Boolean).length
  const dirty = floor !== savedFloor || JSON.stringify(draft) !== JSON.stringify(saved)
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setDraft((d) => ({ ...d, [k]: v }))

  const flip = (k: SwKey, title: string) => {
    const on = !draft.sw[k]
    setDraft((d) => ({ ...d, sw: { ...d.sw, [k]: on } }))
    setFlash(k)
    toast({ title: `${title} ${on ? 'on' : 'off'}`, sub: 'Applies when you save', tone: 'success' })
  }
  const save = () => {
    if (errCount) {
      toast({ title: errCount === 1 ? '1 field needs attention' : `${errCount} fields need attention`, sub: 'Fix the highlighted fields to save', tone: 'error' })
      return
    }
    runSave().then(() => {
      setSaved(draft)
      setSavedFloor(floor)
      setLastSaved(SAVED_AT)
      toast({ title: `Saved ${SAVED_AT}`, sub: 'New rates apply from today', tone: 'success' })
    })
  }
  const discard = () => {
    setDraft(saved)
    setFloor(savedFloor)
    toast({ title: 'Changes discarded', tone: 'success' })
  }

  const mk = (a: [SwKey, string, string]) => {
    const on = draft.sw[a[0]]
    const desc =
      a[0] === 'gridCharge'
        ? on ? 'On: tops up from the grid between 00:00 and 05:00' : a[2]
        : a[0] === 'export'
          ? on ? a[2] : 'Off: surplus is curtailed once the battery is full'
          : a[2]
    return { key: a[0], title: a[1], desc, on }
  }
  const row = (o: ReturnType<typeof mk>) => (
    <div className="srow" key={o.key}>
      <div>
        <div className="st">{o.title}</div>
        <div className="sd"><span key={o.on ? 'on' : 'off'} className={flash === o.key ? 'hx-flash' : undefined}>{o.desc}</span></div>
      </div>
      <button className={o.on ? 'swt on' : 'swt'} role="switch" aria-checked={o.on} aria-label={o.title} onClick={() => flip(o.key, o.title)}></button>
    </div>
  )

  const sendInvite = () => {
    const em = email.trim().toLowerCase()
    if (!EMAIL.test(em)) { setEmailErr('Enter a full email address, like name@company.com'); return }
    if (members.some((m) => m.email.toLowerCase() === em)) { setEmailErr('This person already has access to the site'); return }
    runInvite({ ms: 800 }).then(() => {
      setMembers((m) => [...m, { id: 'inv-' + em, name: em, initials: (em[0] + (em.split('@')[1]?.[0] ?? '')).toUpperCase(), title: '—', email: em, access, last: '—', tone: 'cell', pending: { at: INVITED_AT, by: ME.name }, fresh: true }])
      setInviting(false)
      setEmail('')
      toast({ title: `Invite sent to ${em}`, sub: `${access} access`, tone: 'success' })
    })
  }
  const setAccessFor = (p: Member, a: Access) => {
    setMembers((m) => m.map((x) => (x.id === p.id ? { ...x, access: a } : x)))
    toast({ title: `${p.name.split(' ')[0]} is now ${a === 'Editor' ? 'an Editor' : 'a Viewer'}`, sub: `Changed by ${ME.name} · ${INVITED_AT}`, tone: 'success' })
  }
  const resend = (p: Member) => {
    if (!resendFailed) {
      setResendFailed(true)
      toast({ title: 'Invite not delivered', sub: `The mail service didn't respond for ${p.email}`, tone: 'error', action: { label: 'Try again', run: () => resend({ ...p }) } })
      return
    }
    toast({ title: `Invite resent to ${p.email}`, tone: 'success' })
  }
  const remove = (p: Member) => {
    const idx = members.findIndex((x) => x.id === p.id)
    setMembers((m) => m.filter((x) => x.id !== p.id))
    toast({
      title: p.pending ? `Invite to ${p.email} cancelled` : `${p.name} removed`,
      sub: p.pending ? undefined : 'They can no longer see Westgate Depot',
      tone: 'success',
      action: { label: 'Undo', run: () => setMembers((m) => (m.some((x) => x.id === p.id) ? m : [...m.slice(0, idx), p, ...m.slice(idx)])) },
    })
  }
  const menuFor = (p: Member) => [
    { heading: 'Access' },
    { label: 'Make Editor', icon: <UserCog size={16} />, disabled: p.access === 'Editor', onSelect: () => setAccessFor(p, 'Editor') },
    { label: 'Make Viewer', icon: <UserCog size={16} />, disabled: p.access === 'Viewer', onSelect: () => setAccessFor(p, 'Viewer') },
    ...(p.pending ? [{ label: 'Resend invite', icon: <Mail size={16} />, onSelect: () => resend(p) }] : []),
    'sep' as const,
    { label: p.pending ? 'Cancel invite' : 'Remove from site', icon: <Trash2 size={16} />, danger: true, onSelect: () => remove(p) },
  ]

  const field = (k: 'name' | 'address') => (
    <label className="fld" style={{ gridColumn: '1 / -1' }}>
      <span className="lbl">{k === 'name' ? 'Site name' : 'Address'}</span>
      <input className={errs[k as 'name'] && k === 'name' ? 'inp se-bad' : 'inp'} value={draft[k]} placeholder={k === 'address' ? 'Add the site address' : undefined} aria-invalid={k === 'name' && !!errs.name} onChange={(e) => set(k, e.target.value)} />
      {k === 'name' && <Fe msg={errs.name} />}
    </label>
  )
  const ig = (k: 'imp' | 'exp' | 'closes' | 'cost', label: string, aria: string, pre?: string, post?: string, mode: 'decimal' | 'numeric' = 'decimal') => (
    <label className="fld"><span className="lbl">{label}</span>
      <span className={errs[k] ? 'ig se-bad' : 'ig'}>{pre && <span>{pre}</span>}<input value={draft[k]} inputMode={mode} aria-label={aria} aria-invalid={!!errs[k]} onChange={(e) => set(k, e.target.value)} />{post && <span>{post}</span>}</span>
      <Fe msg={errs[k]} />
    </label>
  )

  return (
    <>
      <div className="ph">
        <div><div className="d">Westgate Depot</div><h1>Settings</h1></div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          {dirty ? (
            <>
              <button className="btn2" onClick={discard} disabled={saving}><RotateCcw size={18} />Discard</button>
              <button className="btn1" onClick={save} disabled={saving}>
                {saving ? <Loader2 size={18} className="hx-spin" /> : <Check size={18} strokeWidth={2} />}{saving ? 'Saving…' : 'Save changes'}
              </button>
            </>
          ) : (
            <span className="mini" style={{ height: 46, padding: '0 18px', fontSize: 15, background: 'var(--n-ff)' }} aria-live="polite"><span className="ldot"></span>{lastSaved ? `Saved ${lastSaved}` : 'Up to date'}</span>
          )}
        </div>
      </div>

      <div className="hrow">
        <section id="site" className="card se-card" aria-label="Site" style={{ flex: '1 1 460px' }}>
          <div className="ct">Site</div>
          <div className="cs">Shown on reports and statements</div>
          {!ready ? <CardSkeleton rows={5} /> : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 16, marginTop: 18 }}>
              {field('name')}
              {field('address')}
              <label className="fld"><span className="lbl">Array size</span><input className="inp" value="120 kWp" readOnly /></label>
              <label className="fld"><span className="lbl">Panels</span><input className="inp" value="300 × 400 W" readOnly /></label>
              <label className="fld"><span className="lbl">Battery</span><input className="inp" value="200 kWh LFP" readOnly /></label>
              <label className="fld"><span className="lbl">Commissioned</span><input className="inp" value="March 2022" readOnly /></label>
            </div>
          )}
        </section>

        <section id="tariff" className="card se-card" aria-label="Tariff" style={{ flex: '1 1 460px', display: 'flex', flexDirection: 'column' }}>
          <div className="ct">Tariff</div>
          <div className="cs">Used for savings, bill estimates and payback</div>
          {!ready ? <CardSkeleton rows={5} /> : (
            <>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 16, marginTop: 18 }}>
                {ig('imp', 'Import rate', 'Import rate in dollars per kWh', '$', 'per kWh')}
                {ig('exp', 'Export rate', 'Export rate in dollars per kWh', '$', 'per kWh')}
                {ig('closes', 'Statement closes on', 'Day of the month the statement closes', undefined, 'of each month', 'numeric')}
                {ig('cost', 'System cost', 'System cost in dollars', '$')}
              </div>
              <div className="flist" style={{ marginTop: 16 }}>
                <div className="frow"><span>Saved in December so far</span><span>$1,379</span></div>
                <div className="frow"><span>Grid bill so far</span><span>$606</span></div>
                <div className="frow"><span>Payback reached</span><span>August 2026</span></div>
              </div>
              <p className="why" style={{ marginTop: 'auto', paddingTop: 16 }}><b>Note:</b> new rates apply from today. Past months keep the rates they were billed at.</p>
            </>
          )}
        </section>
      </div>

      <div className="hrow">
        <section id="battery" className="card se-card" aria-label="Battery" style={{ flex: '1 1 460px' }}>
          <div className="ct">Battery</div>
          <div className="cs">How the battery stores and spends solar</div>
          {!ready ? <CardSkeleton rows={4} /> : (
            <>
              <div className="srow" style={{ marginTop: 8 }}>
                <div><div className="st">Reserve floor</div><div className="sd">Kept back for outages. Higher means more grid power at night.</div></div>
                <Seg role="radiogroup" label="Reserve floor" value={floor} onChange={setFloor} options={[20, 30, 40].map((v) => ({ value: v, label: v + '%' }))} />
              </div>
              {BATT.map((a) => row(mk(a)))}
            </>
          )}
        </section>

        <section id="alerts" className="card se-card" aria-label="Alerts" style={{ flex: '1 1 460px' }}>
          <div className="ct">Alerts</div>
          <div className="cs">Sent by email to everyone with Editor or Owner access</div>
          {!ready ? <CardSkeleton rows={4} /> : <div style={{ marginTop: 8 }}>{ALERTS.map((a) => row(mk(a)))}</div>}
        </section>
      </div>

      <section id="team" className="card se-card" aria-label="Team">
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-start', justifyContent: 'space-between', gap: '12px 24px' }}>
          <div>
            <div className="ct">Team</div>
            <div className="cs">People who can see this site</div>
          </div>
          {!inviting && ready && (
            <button className="btn1" onClick={() => { setInviting(true); setEmail(''); setEmailErr('') }}><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"></path></svg>Invite</button>
          )}
        </div>
        {!ready ? <CardSkeleton rows={4} /> : (
          <>
            {inviting && (
              <div className="se-invite" style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-start', gap: '12px 14px', marginTop: 18, padding: 16, border: '1px solid var(--n-ec)', borderRadius: 16 }}>
                <label className="fld" style={{ flex: '1 1 280px' }}><span className="lbl">Email</span>
                  <input className={emailErr ? 'inp se-bad' : 'inp'} type="email" placeholder="name@company.com" value={email} autoFocus aria-invalid={!!emailErr}
                    onChange={(e) => { setEmail(e.target.value); setEmailErr('') }} onKeyDown={(e) => { if (e.key === 'Enter') sendInvite() }} />
                  <Fe msg={emailErr} />
                </label>
                <div className="fld"><span className="lbl">Access</span>
                  <Seg role="radiogroup" label="Access" value={access} onChange={setAccess} options={(['Viewer', 'Editor'] as Access[]).map((v) => ({ value: v, label: v }))} />
                </div>
                <div style={{ display: 'flex', gap: 14, marginTop: 27 }}>
                  <button className="btn2" onClick={() => setInviting(false)} disabled={sending}>Cancel</button>
                  <button className="btn1" onClick={sendInvite} disabled={sending}>{sending && <Loader2 size={18} className="hx-spin" />}{sending ? 'Sending…' : 'Send invite'}</button>
                </div>
              </div>
            )}
            <div style={{ overflowX: 'auto', marginTop: 12 }}>
              <table className="t" style={{ minWidth: 760 }}>
                <thead>
                  <tr>
                    <th scope="col" style={{ width: '34%' }}>Name</th>
                    <th scope="col" style={{ width: '20%' }}>Role</th>
                    <th scope="col" style={{ width: '16%' }}>Access</th>
                    <th scope="col" style={{ width: '16%' }}>Last active</th>
                    <th scope="col" style={{ width: '14%' }}><span style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)' }}>Status</span></th>
                  </tr>
                </thead>
                <tbody>
                  {members.map((p) => {
                    const [bg, fg] = TONES[p.tone]
                    const owner = p.access === 'Owner'
                    return (
                      <tr key={p.id} className={p.fresh ? 'hx-flash' : undefined}>
                        <th scope="row"><div style={{ display: 'flex', alignItems: 'center', gap: 12 }}><span className="av" style={{ background: bg, color: fg }}>{p.initials}</span><div style={{ minWidth: 0 }}><div style={{ fontSize: 15, color: 'var(--n-0a)', fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis' }}>{p.name}</div><div className="sub2">{p.pending ? `Invited ${p.pending.at} by ${p.pending.by}` : p.title}</div></div></div></th>
                        <td>{p.title}</td>
                        <td>{p.access}</td>
                        <td>{p.last}</td>
                        <td>
                          <div className="se-st">
                            <span className={p.pending ? 'chip cg' : 'chip cn'}>{p.pending ? 'Pending' : 'Active'}</span>
                            {owner
                              ? <span className="se-lock" title="The owner cannot be changed or removed" aria-label="Owner is protected"><Lock size={15} /></span>
                              : <Menu label={`Actions for ${p.name}`} items={menuFor(p)} />}
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>
    </>
  )
}
