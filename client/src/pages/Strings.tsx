import { useState } from 'react'
import Shell from '../components/Shell'

interface StringItem {
  id: string
  inv: string
  roof: string
  now: number
  today: number
  temp: number
  days: number
  bad?: boolean
}

const STRINGS: StringItem[] = [
  { id: 'S-01', inv: 'INV-A', roof: 'South roof', now: 7.5, today: 31.4, temp: 41, days: 18 },
  { id: 'S-02', inv: 'INV-A', roof: 'South roof', now: 7.6, today: 31.9, temp: 42, days: 18 },
  { id: 'S-03', inv: 'INV-A', roof: 'South roof', now: 7.4, today: 31.2, temp: 41, days: 18 },
  { id: 'S-04', inv: 'INV-B', roof: 'South roof', now: 7.5, today: 31.6, temp: 43, days: 18 },
  { id: 'S-05', inv: 'INV-B', roof: 'South roof', now: 7.6, today: 31.8, temp: 42, days: 18 },
  { id: 'S-06', inv: 'INV-B', roof: 'West roof', now: 7.3, today: 31.0, temp: 40, days: 18 },
  { id: 'S-07', inv: 'INV-C', roof: 'Annex roof', now: 5.6, today: 24.6, temp: 39, days: 94, bad: true },
  { id: 'S-08', inv: 'INV-C', roof: 'Annex roof', now: 5.9, today: 23.4, temp: 39, days: 94, bad: true },
  { id: 'S-09', inv: 'INV-C', roof: 'East roof', now: 7.5, today: 31.7, temp: 40, days: 18 },
  { id: 'S-10', inv: 'INV-D', roof: 'West roof', now: 7.4, today: 31.5, temp: 41, days: 18 },
  { id: 'S-11', inv: 'INV-D', roof: 'West roof', now: 7.6, today: 32.0, temp: 42, days: 18 },
  { id: 'S-12', inv: 'INV-D', roof: 'West roof', now: 7.5, today: 31.9, temp: 41, days: 18 },
]
const ROOFS: [string, string[]][] = [
  ['South roof', ['S-01', 'S-02', 'S-03', 'S-04', 'S-05']],
  ['West roof', ['S-06', 'S-10', 'S-11', 'S-12']],
  ['Annex roof', ['S-07', 'S-08']],
  ['East roof', ['S-09']],
]
const WEEK: [string, number][] = [
  ['Sun 6', 621],
  ['Mon 7', 590],
  ['Tue 8', 455],
  ['Wed 9', 566],
  ['Thu 10', 603],
  ['Fri 11', 584],
  ['Today', 364],
]
const EXPECTED = 7.4

function byId(id: string): StringItem {
  const s = STRINGS.find((x) => x.id === id)
  if (!s) throw new Error('Unknown string ' + id)
  return s
}
function signed(n: number): string {
  return (n > 0 ? '+' : n < 0 ? '−' : '') + Math.abs(n)
}

type Tab = 'all' | 'att' | 'ok'

export default function Strings() {
  const [sel, setSel] = useState('S-07')
  const [booked, setBooked] = useState<Record<string, boolean>>({})
  const [issues, setIssues] = useState<Record<string, boolean>>({})
  const [tab, setTab] = useState<Tab>('all')
  const [q, setQ] = useState('')

  const setBook = (id: string, v: boolean) =>
    setBooked((prev) => {
      const n = { ...prev }
      if (v) n[id] = true
      else delete n[id]
      return n
    })

  const roofs = ROOFS.map(([name, ids]) => {
    let kw = 0
    const tiles = ids.map((id) => {
      const s = byId(id)
      const isSel = sel === id
      const pct = Math.round((s.now / EXPECTED - 1) * 100)
      kw += s.now
      return {
        id,
        inv: s.inv,
        now: s.now.toFixed(1),
        sel: isSel,
        cls: 'tile' + (s.bad ? ' bad' : '') + (isSel ? ' on' : ''),
        delta: s.bad ? (booked[id] ? 'Cleaning Mon' : signed(pct) + '% · soiling') : signed(pct) + '%',
        aria: id + ', ' + s.now + ' kilowatts, ' + pct + ' percent versus expected',
      }
    })
    return {
      name,
      n: ids.length,
      basis: ids.length * 112,
      maxw: ids.length * 150 + (ids.length - 1) * 10,
      tiles,
      kw: kw.toFixed(1),
    }
  })

  const s = byId(sel)
  const pct = Math.round((s.now / EXPECTED - 1) * 100)
  const share = s.today / 364
  const maxV = 60
  const week = WEEK.map((w, i) => {
    const v = w[1] * share
    const H = Math.round((v / maxV) * 150)
    const last = i === WEEK.length - 1
    return {
      lab: w[0],
      v: v.toFixed(1),
      h: H,
      lb: H + 8,
      cls: last ? 'col nohover on' : 'col nohover',
      bcls: last ? 'qs k' : 'qs g',
    }
  })
  const isB = !!booked[s.id]
  const issue = !!issues[s.id]
  const d = {
    id: s.id,
    roof: s.roof,
    inv: s.inv,
    now: s.now.toFixed(1),
    today: s.today.toFixed(1),
    temp: s.temp,
    vs: signed(pct) + '%',
    vsColor: s.bad ? '#C62533' : '#0A0A0A',
    cleaned: s.days + ' days ago',
    cleanColor: s.days > 60 ? '#C62533' : '#0A0A0A',
    ok: !s.bad,
    status: s.bad ? (isB ? 'Cleaning Mon 14 Dec' : 'Soiling likely') : 'Normal',
    stCls: s.bad ? (isB ? 'chip cg' : 'chip cp') : 'chip cn',
    canBook: !!s.bad && !isB,
    isBooked: !!s.bad && isB,
    issueCls: issue ? 'btn2 done' : 'btn2',
    issueLabel: issue ? 'Issue logged' : 'Log an issue',
    pattern: s.bad ? 'About 20% behind, every hour' : 'Within 3% of the other strings',
    cause: s.bad ? 'Dirt on the panels' : 'None found',
    gainLabel: s.bad ? 'Gain from cleaning' : 'Next cleaning due',
    gain: s.bad ? 'About 13 kWh a day' : 'In ' + (90 - s.days) + ' days',
    why: s.bad
      ? 'The gap holds at every hour and in every kind of weather, so it isn’t shade or a wiring fault. Both Annex strings drifted together since their last cleaning 94 days ago.'
      : 'Tracking the rest of the array all day. Strings on the South and West roofs are cleaned every 90 days.',
  }
  const toggleIssue = () =>
    setIssues((prev) => {
      const n = { ...prev }
      if (n[s.id]) delete n[s.id]
      else n[s.id] = true
      return n
    })

  const query = q.toLowerCase()
  const badCount = STRINGS.filter((x) => x.bad).length
  const list = STRINGS.filter((x) => {
    if (tab === 'att' && !x.bad) return false
    if (tab === 'ok' && x.bad) return false
    if (!query) return true
    return (x.id + ' ' + x.inv + ' ' + x.roof).toLowerCase().indexOf(query) >= 0
  })
  const rows = list.map((x) => {
    const p = Math.round((x.now / EXPECTED - 1) * 100)
    const b = !!booked[x.id]
    let status = 'Normal'
    let stCls = 'chip cn'
    if (x.bad) {
      status = b ? 'Cleaning Mon 14 Dec' : 'Soiling likely'
      stCls = b ? 'chip cg' : 'chip cp'
    }
    return {
      id: x.id,
      where: x.roof + ' · ' + x.inv,
      now: x.now.toFixed(1),
      today: x.today.toFixed(1),
      temp: x.temp,
      w: ((x.now / 10) * 100).toFixed(0) + '%',
      barColor: x.bad ? '#E5484D' : '#BDBDBD',
      vs: signed(p) + '%',
      bad: !!x.bad,
      ok: !x.bad,
      cleaned: x.days + ' days ago',
      cleanColor: x.days > 60 ? '#C62533' : '#0A0A0A',
      status,
      stCls,
      canBook: !!x.bad && !b,
      isBooked: !!x.bad && b,
    }
  })
  const tabs: { key: Tab; label: string }[] = [
    { key: 'all', label: 'All · 12' },
    { key: 'att', label: 'Needs attention · ' + badCount },
    { key: 'ok', label: 'Normal · ' + (STRINGS.length - badCount) },
  ]

  return (
    <Shell>
      <div className="ph">
        <div>
          <div className="d">Saturday, 12 December 2026</div>
          <h1>Strings</h1>
        </div>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 10, height: 46, padding: '0 20px 0 16px', borderRadius: 23, background: '#FFFFFF', fontSize: 15.5, whiteSpace: 'nowrap' }}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 5h14l-2 10H4z" /><path d="M5 10h14M11.5 5l-1.5 10" /></svg>
          12 strings · 300 panels · 4 inverters
        </span>
      </div>

      <section className="card" aria-label="Roof layout">
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-start', justifyContent: 'space-between', gap: '12px 24px' }}>
          <div>
            <div className="ct">Roof layout</div>
            <div className="cs">Each tile is one string of 25 panels, showing output now. Pick one for its detail.</div>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px 18px', paddingTop: 4 }}>
            <span className="lg"><span className="sw" style={{ background: '#F6F6F6', boxShadow: 'inset 0 0 0 1px #E6E6E6' }} />Normal</span>
            <span className="lg"><span className="sw" style={{ background: '#FFF4F5', boxShadow: 'inset 0 0 0 1px #F8D3D8' }} />Below expected</span>
            <span className="lg"><span className="sw" style={{ background: '#0A0A0A' }} />Selected</span>
          </div>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '20px 24px', marginTop: 20 }}>
          {roofs.map((rf) => (
            <div key={rf.name} className="roof" style={{ flex: `${rf.n} 1 ${rf.basis}px`, maxWidth: rf.maxw }}>
              <div className="rl2"><span>{rf.name}</span><span className="tnum">{rf.kw} kW</span></div>
              <div className="tiles" style={{ gridTemplateColumns: `repeat(${rf.n}, minmax(0, 1fr))` }}>
                {rf.tiles.map((t) => (
                  <button key={t.id} className={t.cls} onClick={() => setSel(t.id)} aria-pressed={t.sel} aria-label={t.aria}>
                    <span className="tid">{t.id}<span style={{ fontSize: 12.5, fontWeight: 400, opacity: 0.7 }}>{t.inv}</span></span>
                    <span><span className="tv" style={{ display: 'block' }}>{t.now}<small>kW</small></span><span className="td">{t.delta}</span></span>
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="card" aria-label="String detail">
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '14px 24px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
            <span className="big" style={{ fontSize: 36 }}>{d.id}</span>
            <div>
              <div style={{ fontSize: 15.5 }}>{d.roof} · {d.inv}</div>
              <div className="cs" style={{ marginTop: 2 }}>25 panels × 400 W · 10 kWp</div>
            </div>
            <span className={d.stCls}>{d.ok && <span className="ldot" />}{d.status}</span>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
            {d.canBook && (
              <button className="btn1" onClick={() => setBook(s.id, true)}><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 3.5c3 3.6 5.5 6.6 5.5 9.6a5.5 5.5 0 0 1-11 0c0-3 2.5-6 5.5-9.6z" /></svg>Book cleaning</button>
            )}
            {d.isBooked && (
              <button className="btn2 done" onClick={() => setBook(s.id, false)} aria-label="Cleaning booked for Monday. Click to cancel."><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>Cleaning Mon 14 Dec</button>
            )}
            <button className={d.issueCls} onClick={toggleIssue}><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 4l9 16H3z" /><path d="M12 10v4.5M12 17.5v.2" /></svg>{d.issueLabel}</button>
          </div>
        </div>
        <div className="fs" style={{ gridTemplateColumns: 'repeat(6, minmax(0, 1fr))', marginTop: 20 }}>
          <div className="fc"><div className="fl">Output now</div><div className="fv">{d.now} kW</div></div>
          <div className="fc"><div className="fl">Expected now</div><div className="fv">7.4 kW</div></div>
          <div className="fc"><div className="fl">vs expected</div><div className="fv" style={{ color: d.vsColor }}>{d.vs}</div></div>
          <div className="fc"><div className="fl">Today</div><div className="fv">{d.today} kWh</div></div>
          <div className="fc"><div className="fl">Module temp</div><div className="fv">{d.temp} °C</div></div>
          <div className="fc"><div className="fl">Last cleaned</div><div className="fv" style={{ color: d.cleanColor }}>{d.cleaned}</div></div>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '20px 32px', marginTop: 22 }}>
          <div style={{ flex: '1.3 1 440px', minWidth: 0 }}>
            <div style={{ fontSize: 15 }}>Last 7 days</div>
            <div className="cs" style={{ marginTop: 2 }}>kWh per day from this string</div>
            <div style={{ display: 'flex', marginTop: 12, height: 210 }}>
              {week.map((w) => (
                <div key={w.lab} className={w.cls} style={{ cursor: 'default' }}>
                  <span className="plot" style={{ display: 'block', height: 180 }}>
                    <span className="qrow" style={{ justifyContent: 'center', padding: 0 }}><span className="q w12"><span className={w.bcls} style={{ height: w.h }} /></span></span>
                    <span className="vlab" style={{ bottom: w.lb }}>{w.v}</span>
                  </span>
                  <span className="xl">{w.lab}</span>
                </div>
              ))}
            </div>
          </div>
          <div style={{ flex: '1 1 340px', minWidth: 0 }}>
            <div className="flist">
              <div className="frow"><span>Pattern</span><span>{d.pattern}</span></div>
              <div className="frow"><span>Likely cause</span><span>{d.cause}</span></div>
              <div className="frow"><span>{d.gainLabel}</span><span>{d.gain}</span></div>
            </div>
            <p className="why"><b>Why:</b> {d.why}</p>
          </div>
        </div>
      </section>

      <section className="card" aria-label="All strings">
        <div className="ct">All strings</div>
        <div className="cs">Output is compared with what each string should make in this light.</div>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '12px 16px', marginTop: 18 }}>
          <div className="seg" role="tablist" aria-label="Filter strings">
            {tabs.map((tb) => (
              <button key={tb.key} role="tab" className={tab === tb.key ? 'segb on' : 'segb'} aria-selected={tab === tb.key} onClick={() => setTab(tb.key)}>{tb.label}</button>
            ))}
          </div>
          <div style={{ flex: 1 }} />
          <label className="srch" style={{ width: 360, maxWidth: '100%' }}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#5C5C5C" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5" /><path d="M20 20l-4.2-4.2" /></svg>
            <input type="search" placeholder="Find a string, inverter or roof" aria-label="Find a string" value={q} onChange={(e) => setQ(e.target.value)} />
          </label>
        </div>
        <div style={{ overflowX: 'auto', marginTop: 12 }}>
          <table className="t" style={{ minWidth: 960 }}>
            <thead>
              <tr>
                <th scope="col" style={{ width: '17%' }}>String</th>
                <th scope="col" style={{ width: '16%' }}>Output now</th>
                <th scope="col" style={{ width: '11%' }}>vs expected</th>
                <th scope="col" style={{ width: '10%' }}>Today</th>
                <th scope="col" style={{ width: '10%' }}>Module temp</th>
                <th scope="col" style={{ width: '11%' }}>Last cleaned</th>
                <th scope="col" style={{ width: '14%' }}>Status</th>
                <th scope="col" style={{ width: '11%' }}><span style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)' }}>Action</span></th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <th scope="row"><button className="rowbtn" onClick={() => setSel(r.id)} aria-label={`Show detail for ${r.id}`}><div className="rid" style={{ fontSize: 15, color: '#0A0A0A', fontWeight: 500 }}>{r.id}</div><div className="sub2">{r.where}</div></button></th>
                  <td><div style={{ display: 'flex', alignItems: 'center', gap: 12 }}><span style={{ width: 52 }}>{r.now} kW</span><span className="trk"><span style={{ width: r.w, background: r.barColor }} /></span></div></td>
                  <td>{r.bad && <span className="chip cp">{r.vs}</span>}{r.ok && <span style={{ color: '#6B6B6B' }}>{r.vs}</span>}</td>
                  <td>{r.today} kWh</td>
                  <td>{r.temp} °C</td>
                  <td style={{ color: r.cleanColor }}>{r.cleaned}</td>
                  <td><span className={r.stCls}>{r.ok && <span className="ldot" />}{r.status}</span></td>
                  <td style={{ textAlign: 'right', paddingRight: 0 }}>{r.canBook && <button className="pg" onClick={() => setBook(r.id, true)} aria-label={`Book cleaning for ${r.id}`}>Book cleaning</button>}{r.isBooked && <button className="lnk" onClick={() => setBook(r.id, false)} aria-label={`Cancel cleaning for ${r.id}`}>Undo</button>}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {rows.length === 0 && (
            <div style={{ padding: '40px 0 24px', textAlign: 'center', fontSize: 15, color: '#6B6B6B' }}>No strings match “{q}”.</div>
          )}
        </div>
      </section>
    </Shell>
  )
}
