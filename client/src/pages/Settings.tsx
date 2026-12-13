import { useState } from 'react'
import Shell from '../components/Shell'

type SwKey = 'low' | 'offline' | 'floor' | 'daily' | 'gridCharge' | 'export'
type Access = 'Viewer' | 'Editor'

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
interface Person {
  name: string
  sub: string
  role: string
  access: string
  last: string
  bg: string
  fg: string
}
const TEAM: Person[] = [
  { name: 'Amara Okafor', sub: 'Site manager', role: 'Site manager', access: 'Owner', last: 'Now', bg: '#0A0A0A', fg: '#FFFFFF' },
  { name: 'Daniel Reyes', sub: 'Operations', role: 'Operations lead', access: 'Editor', last: '2 h ago', bg: '#E3F6EA', fg: '#15803D' },
  { name: 'Lena Vogt', sub: 'Finance', role: 'Finance', access: 'Viewer', last: 'Yesterday', bg: '#F0F0F0', fg: '#2B2B2B' },
]
function initials(n: string): string {
  const p = n.split(/[\s@.]+/).filter(Boolean)
  return ((p[0] || '?')[0] + ((p[1] || '')[0] || '')).toUpperCase()
}

export default function Settings() {
  const [sw, setSw] = useState<Record<SwKey, boolean>>({ low: true, offline: true, floor: false, daily: true, gridCharge: false, export: true })
  const [floor, setFloor] = useState(20)
  const [dirty, setDirty] = useState(false)
  const [saved, setSaved] = useState(false)
  const [inviting, setInviting] = useState(false)
  const [email, setEmail] = useState('')
  const [access, setAccess] = useState<Access>('Viewer')
  const [invited, setInvited] = useState<{ email: string; access: Access }[]>([])

  const flip = (k: SwKey) => {
    setSw({ ...sw, [k]: !sw[k] })
    setDirty(true)
  }
  const mk = (a: [SwKey, string, string]) => {
    const on = !!sw[a[0]]
    const desc =
      a[0] === 'gridCharge'
        ? on ? 'On: tops up from the grid between 00:00 and 05:00' : a[2]
        : a[0] === 'export'
          ? on ? a[2] : 'Off: surplus is curtailed once the battery is full'
          : a[2]
    return { key: a[0], title: a[1], desc, on, cls: on ? 'swt on' : 'swt', flip: () => flip(a[0]) }
  }
  const alerts = ALERTS.map(mk)
  const batt = BATT.map(mk)
  const floors = [20, 30, 40].map((v) => ({
    v,
    label: v + '%',
    on: floor === v,
    cls: floor === v ? 'segb on' : 'segb',
    pick: () => {
      setFloor(v)
      setDirty(true)
    },
  }))
  const accessOpts = (['Viewer', 'Editor'] as Access[]).map((v) => ({
    v,
    label: v,
    on: access === v,
    cls: access === v ? 'segb on' : 'segb',
    pick: () => setAccess(v),
  }))
  const team = [
    ...TEAM.map((p) => ({ ...p, key: p.name, ini: initials(p.name), status: 'Active', stCls: 'chip cn' })),
    ...invited.map((p, i) => ({
      key: 'inv-' + i,
      name: p.email,
      sub: 'Invited today',
      role: '—',
      access: p.access,
      last: '—',
      bg: '#F0F0F0',
      fg: '#2B2B2B',
      ini: initials(p.email),
      status: 'Invite sent',
      stCls: 'chip cg',
    })),
  ]
  const touch = () => {
    if (!dirty) setDirty(true)
  }
  const save = () => {
    setDirty(false)
    setSaved(true)
  }
  const sendInvite = () => {
    const em = email.trim()
    if (!em) return
    setInviting(false)
    setInvited([...invited, { email: em, access }])
  }

  return (
    <Shell>
      <div className="ph">
        <div><div className="d">Westgate Depot</div><h1>Settings</h1></div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          {dirty && (
            <button className="btn1" onClick={save}><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"></path></svg>Save changes</button>
          )}
          {!dirty && (
            <span className="mini" style={{ height: 46, padding: '0 18px', fontSize: 15, background: '#FFFFFF' }}><span className="ldot"></span>{saved ? 'Changes saved' : 'Up to date'}</span>
          )}
        </div>
      </div>

      <div className="hrow">
        <section className="card" aria-label="Site" style={{ flex: '1 1 460px' }}>
          <div className="ct">Site</div>
          <div className="cs">Shown on reports and statements</div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 16, marginTop: 18 }}>
            <label className="fld" style={{ gridColumn: '1 / -1' }}><span className="lbl">Site name</span><input className="inp" defaultValue="Westgate Depot" onInput={touch} /></label>
            <label className="fld" style={{ gridColumn: '1 / -1' }}><span className="lbl">Address</span><input className="inp" placeholder="Add the site address" onInput={touch} /></label>
            <label className="fld"><span className="lbl">Array size</span><input className="inp" value="120 kWp" readOnly /></label>
            <label className="fld"><span className="lbl">Panels</span><input className="inp" value="300 × 400 W" readOnly /></label>
            <label className="fld"><span className="lbl">Battery</span><input className="inp" value="200 kWh LFP" readOnly /></label>
            <label className="fld"><span className="lbl">Commissioned</span><input className="inp" value="March 2022" readOnly /></label>
          </div>
        </section>

        <section className="card" aria-label="Tariff" style={{ flex: '1 1 460px', display: 'flex', flexDirection: 'column' }}>
          <div className="ct">Tariff</div>
          <div className="cs">Used for savings, bill estimates and payback</div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 16, marginTop: 18 }}>
            <label className="fld"><span className="lbl">Import rate</span><span className="ig"><span>$</span><input defaultValue="0.21" inputMode="decimal" aria-label="Import rate in dollars per kWh" onInput={touch} /><span>per kWh</span></span></label>
            <label className="fld"><span className="lbl">Export rate</span><span className="ig"><span>$</span><input defaultValue="0.07" inputMode="decimal" aria-label="Export rate in dollars per kWh" onInput={touch} /><span>per kWh</span></span></label>
            <label className="fld"><span className="lbl">Statement closes on</span><span className="ig"><input defaultValue="31" inputMode="numeric" aria-label="Day of the month the statement closes" onInput={touch} /><span>of each month</span></span></label>
            <label className="fld"><span className="lbl">System cost</span><span className="ig"><span>$</span><input defaultValue="168,000" inputMode="decimal" aria-label="System cost in dollars" onInput={touch} /></span></label>
          </div>
          <div className="flist" style={{ marginTop: 16 }}>
            <div className="frow"><span>Saved in December so far</span><span>$1,379</span></div>
            <div className="frow"><span>Grid bill so far</span><span>$606</span></div>
            <div className="frow"><span>Payback reached</span><span>August 2026</span></div>
          </div>
          <p className="why" style={{ marginTop: 'auto', paddingTop: 16 }}><b>Note:</b> new rates apply from today. Past months keep the rates they were billed at.</p>
        </section>
      </div>

      <div className="hrow">
        <section className="card" aria-label="Battery" style={{ flex: '1 1 460px' }}>
          <div className="ct">Battery</div>
          <div className="cs">How the battery stores and spends solar</div>
          <div className="srow" style={{ marginTop: 8 }}>
            <div><div className="st">Reserve floor</div><div className="sd">Kept back for outages. Higher means more grid power at night.</div></div>
            <div className="seg" role="radiogroup" aria-label="Reserve floor">
              {floors.map((fl) => (
                <button key={fl.v} role="radio" className={fl.cls} aria-checked={fl.on} onClick={fl.pick}>{fl.label}</button>
              ))}
            </div>
          </div>
          {batt.map((o) => (
            <div className="srow" key={o.key}>
              <div><div className="st">{o.title}</div><div className="sd">{o.desc}</div></div>
              <button className={o.cls} role="switch" aria-checked={o.on} aria-label={o.title} onClick={o.flip}></button>
            </div>
          ))}
        </section>

        <section className="card" aria-label="Alerts" style={{ flex: '1 1 460px' }}>
          <div className="ct">Alerts</div>
          <div className="cs">Sent by email to everyone with Editor or Owner access</div>
          <div style={{ marginTop: 8 }}>
            {alerts.map((o) => (
              <div className="srow" key={o.key}>
                <div><div className="st">{o.title}</div><div className="sd">{o.desc}</div></div>
                <button className={o.cls} role="switch" aria-checked={o.on} aria-label={o.title} onClick={o.flip}></button>
              </div>
            ))}
          </div>
        </section>
      </div>

      <section className="card" aria-label="Team">
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-start', justifyContent: 'space-between', gap: '12px 24px' }}>
          <div>
            <div className="ct">Team</div>
            <div className="cs">People who can see this site</div>
          </div>
          {!inviting && (
            <button className="btn1" onClick={() => { setInviting(true); setEmail('') }}><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"></path></svg>Invite</button>
          )}
        </div>
        {inviting && (
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', gap: '12px 14px', marginTop: 18, padding: 16, border: '1px solid #ECECEC', borderRadius: 16 }}>
            <label className="fld" style={{ flex: '1 1 280px' }}><span className="lbl">Email</span><input className="inp" type="email" placeholder="name@company.com" onInput={(e) => setEmail(e.currentTarget.value || '')} /></label>
            <div className="fld"><span className="lbl">Access</span>
              <div className="seg" role="radiogroup" aria-label="Access">
                {accessOpts.map((a) => (
                  <button key={a.v} role="radio" className={a.cls} aria-checked={a.on} onClick={a.pick}>{a.label}</button>
                ))}
              </div>
            </div>
            <button className="btn2" onClick={() => setInviting(false)}>Cancel</button>
            <button className="btn1" onClick={sendInvite}>Send invite</button>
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
              {team.map((p) => (
                <tr key={p.key}>
                  <th scope="row"><div style={{ display: 'flex', alignItems: 'center', gap: 12 }}><span className="av" style={{ background: p.bg, color: p.fg }}>{p.ini}</span><div style={{ minWidth: 0 }}><div style={{ fontSize: 15, color: '#0A0A0A', fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis' }}>{p.name}</div><div className="sub2">{p.sub}</div></div></div></th>
                  <td>{p.role}</td>
                  <td>{p.access}</td>
                  <td>{p.last}</td>
                  <td><span className={p.stCls}>{p.status}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </Shell>
  )
}
