import { Fragment, useState } from 'react'
import Shell from '../components/Shell'

interface StringInfo {
  inv: string
  roof: string
  now: number
  today: number
  temp: number
  soiled?: boolean
}

interface PanelData {
  w: number
  kwh: number
  temp: number
  v: number
  hot: boolean
}

const STRINGS: Record<string, StringInfo> = {
  'S-01': { inv: 'INV-A', roof: 'South roof', now: 7500, today: 31.4, temp: 41 },
  'S-02': { inv: 'INV-A', roof: 'South roof', now: 7600, today: 31.9, temp: 42 },
  'S-03': { inv: 'INV-A', roof: 'South roof', now: 7400, today: 31.2, temp: 41 },
  'S-04': { inv: 'INV-B', roof: 'South roof', now: 7500, today: 31.6, temp: 43 },
  'S-05': { inv: 'INV-B', roof: 'South roof', now: 7600, today: 31.8, temp: 42 },
  'S-06': { inv: 'INV-B', roof: 'West roof', now: 7300, today: 31.0, temp: 40 },
  'S-07': { inv: 'INV-C', roof: 'Annex roof', now: 5600, today: 24.6, temp: 39, soiled: true },
  'S-08': { inv: 'INV-C', roof: 'Annex roof', now: 5900, today: 23.4, temp: 39, soiled: true },
  'S-09': { inv: 'INV-C', roof: 'East roof', now: 7500, today: 31.7, temp: 40 },
  'S-10': { inv: 'INV-D', roof: 'West roof', now: 7400, today: 31.5, temp: 41 },
  'S-11': { inv: 'INV-D', roof: 'West roof', now: 7600, today: 32.0, temp: 42 },
  'S-12': { inv: 'INV-D', roof: 'West roof', now: 7500, today: 31.9, temp: 41 },
}
const ROOFS: [string, string[]][] = [
  ['South roof', ['S-01', 'S-02', 'S-03', 'S-04', 'S-05']],
  ['West roof', ['S-06', 'S-10', 'S-11', 'S-12']],
  ['East roof', ['S-09']],
  ['Annex roof', ['S-07', 'S-08']],
]
const EXP = 296
const HOT = { s: 'S-03', n: 7, w: 182 }

function rnd(i: number): number {
  const x = Math.sin(i * 12.9898 + 78.233) * 43758.5453
  return x - Math.floor(x)
}

function build(): Record<string, PanelData[]> {
  const out: Record<string, PanelData[]> = {}
  let seed = 1
  Object.keys(STRINGS).forEach((id) => {
    const s = STRINGS[id]
    const amp = s.soiled ? 9 : 8
    const vals: number[] = []
    const fixed: Record<number, number> = {}
    if (id === HOT.s) fixed[HOT.n - 1] = HOT.w
    const freeN = 25 - Object.keys(fixed).length
    const target = s.now - (fixed[HOT.n - 1] || 0)
    let sum = 0
    for (let i = 0; i < 25; i++) {
      if (fixed[i] !== undefined) {
        vals.push(fixed[i])
        continue
      }
      const v = target / freeN + (rnd(seed++) - 0.5) * 2 * amp
      vals.push(v)
      sum += v
    }
    const adj = (target - sum) / freeN
    let tot = 0
    for (let j = 0; j < 25; j++) {
      if (fixed[j] === undefined) vals[j] = Math.round(vals[j] + adj)
      tot += vals[j]
    }
    for (let k = 0; k < 25; k++) {
      if (fixed[k] === undefined) {
        vals[k] += s.now - tot
        break
      }
    }
    out[id] = vals.map((w, i) => {
      const hot = fixed[i] !== undefined
      const temp = hot ? 58 : Math.round(s.temp + (rnd(seed++) - 0.5) * 3)
      const volt = hot ? 27.8 : (s.soiled ? 32.9 : 33.4) + Math.round((rnd(seed++) - 0.5) * 6) / 10
      return { w, kwh: (s.today * w) / s.now, temp, v: volt, hot }
    })
  })
  return out
}
const PANELS = build()

function bin(r: number): string {
  return r >= 1.02 ? 'b5' : r >= 0.98 ? 'b4' : r >= 0.94 ? 'b3' : r >= 0.85 ? 'b2' : r >= 0.7 ? 'b1' : 'b0'
}
function signed(n: number): string {
  return (n > 0 ? '+' : n < 0 ? '−' : '') + Math.abs(n)
}

function computeStats() {
  let best: { w: number; id: string; roof: string } = { w: -Infinity, id: '', roof: '' }
  let worst: { w: number; id: string } = { w: Infinity, id: '' }
  let low = 0
  let all = 0
  ROOFS.forEach((r) => {
    r[1].forEach((id) => {
      PANELS[id].forEach((p, i) => {
        all += p.w
        if (p.w / EXP < 0.85) low++
        if (p.w > best.w) best = { w: p.w, id: id + ' #' + (i + 1), roof: STRINGS[id].roof }
        if (p.w < worst.w) worst = { w: p.w, id: id + ' #' + (i + 1) }
      })
    })
  })
  return { best, worst, low, avg: Math.round(all / 300) }
}
const STATS = computeStats()

type Mode = 'now' | 'today'

const MODES: [Mode, string][] = [
  ['now', 'Output now'],
  ['today', 'Today'],
]

export default function Panels() {
  const [selKey, setSelKey] = useState('S-03:7')
  const [mode, setMode] = useState<Mode>('now')
  const [vals, setVals] = useState(true)
  const [ticket, setTicket] = useState(false)
  const [booked, setBooked] = useState<Record<string, boolean>>({})

  const roofs = ROOFS.map((r) => {
    let rtot = 0
    const rows = r[1].map((id) => {
      const s = STRINGS[id]
      rtot += s.now
      const panels = PANELS[id].map((p, i) => {
        const key = id + ':' + (i + 1)
        const ratio = p.w / EXP
        const on = selKey === key
        const label = vals ? (mode === 'now' ? String(p.w) : p.kwh.toFixed(2)) : ''
        return {
          key,
          cls: 'pq ' + bin(ratio) + (on ? ' on' : ''),
          sel: on,
          label,
          aria:
            id + ' panel ' + (i + 1) + ', ' + p.w + ' W, ' + Math.round(ratio * 100) + ' percent of expected, ' + p.kwh.toFixed(2) + ' kWh today',
        }
      })
      return { id, total: mode === 'now' ? (s.now / 1000).toFixed(1) + ' kW' : s.today.toFixed(1) + ' kWh', panels }
    })
    const today = r[1].reduce((a, id) => a + STRINGS[id].today, 0)
    return {
      name: r[0] + ' · ' + r[1].length * 25 + ' panels',
      total: mode === 'now' ? (rtot / 1000).toFixed(1) + ' kW' : today.toFixed(1) + ' kWh',
      rows,
    }
  })

  const parts = selKey.split(':')
  const sid = parts[0]
  const n = +parts[1]
  const s = STRINGS[sid]
  const p = PANELS[sid][n - 1]
  const ratio = p.w / EXP
  const pct = Math.round((ratio - 1) * 100)
  const isBooked = !!booked[sid]
  let status = 'Normal'
  let stCls = 'chip cn'
  let why = 'Within a few percent of its neighbours. Nothing to do.'
  let hasAction = false
  let act: () => void = () => {}
  let actLabel = ''
  let actCls = 'pg'

  const toggleBooked = (id: string) => {
    setBooked((prev) => {
      const b = Object.assign({}, prev)
      if (b[id]) delete b[id]
      else b[id] = true
      return b
    })
  }
  const toggleTicket = () => setTicket((t) => !t)

  if (p.hot) {
    status = ticket ? 'Ticket open' : 'Likely hot spot'
    stCls = ticket ? 'chip cgy' : 'chip cp'
    why =
      'This panel runs 17 °C hotter than its neighbours and its voltage has dropped by a sixth, which usually means a failed cell or bypass diode. It needs a technician, not a clean.'
    hasAction = true
    act = toggleTicket
    actLabel = ticket ? 'Ticket created · undo' : 'Create repair ticket'
    actCls = ticket ? 'btn2 done' : 'btn1'
  } else if (s.soiled) {
    status = isBooked ? 'Cleaning Mon 14 Dec' : 'Soiling likely'
    stCls = isBooked ? 'chip cg' : 'chip cp'
    why = 'Every panel on the Annex roof is down by about the same amount, at every hour. An even loss like that points to dirt, not damage.'
    hasAction = true
    act = () => toggleBooked(sid)
    actLabel = isBooked ? 'Cleaning booked · undo' : 'Book cleaning for ' + sid
    actCls = isBooked ? 'btn2 done' : 'btn1'
  } else if (ratio >= 1.02) {
    why = 'A little above expected. Panels at the cooler ends of a row usually run slightly ahead.'
  }
  const sel = {
    id: sid + ' · panel ' + n,
    where: s.roof + ' · ' + s.inv + ' · position ' + n + ' of 25',
    swCls: bin(ratio),
    status,
    stCls,
    w: p.w,
    vs: signed(pct) + '%',
    vsColor: ratio < 0.85 ? '#C62533' : '#0A0A0A',
    kwh: p.kwh.toFixed(2),
    temp: p.temp,
    tColor: p.hot ? '#C62533' : '#0A0A0A',
    v: p.v.toFixed(1),
    a: (p.w / p.v).toFixed(2),
  }

  const stringRow = (id: string) => {
    const b = !!booked[id]
    return {
      status: b ? 'Cleaning Mon 14 Dec' : 'Soiling',
      stCls: b ? 'chip cg' : 'chip cp',
      label: b ? 'Undo' : 'Book cleaning',
      cls: b ? 'lnk' : 'pg',
      act: () => toggleBooked(id),
    }
  }
  const s07 = stringRow('S-07')
  const s08 = stringRow('S-08')

  return (
    <Shell>
      <div className="ph">
        <div>
          <div className="d">Saturday, 12 December 2026 · 13:40</div>
          <h1>Panels</h1>
        </div>
        <span
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 10,
            height: 46,
            padding: '0 20px 0 16px',
            borderRadius: 23,
            background: '#FFFFFF',
            fontSize: 15.5,
            whiteSpace: 'nowrap',
          }}
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" aria-hidden="true">
            <rect x="3.5" y="3.5" width="7" height="7" rx="1.5" />
            <rect x="13.5" y="3.5" width="7" height="7" rx="1.5" />
            <rect x="3.5" y="13.5" width="7" height="7" rx="1.5" />
            <rect x="13.5" y="13.5" width="7" height="7" rx="1.5" />
          </svg>
          300 panels · 400 W each
        </span>
      </div>

      <div className="hrow">
        <section className="card stat" aria-label="Average per panel">
          <span className="ct">Average per panel</span>
          <span className="cs">Output now, all 300 panels</span>
          <div style={{ marginTop: 'auto', paddingTop: 18 }}>
            <span className="big">
              {STATS.avg}
              <span className="unit">W</span>
            </span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 12, flexWrap: 'wrap' }}>
              <span className="mini">296 W expected</span>
              <span style={{ fontSize: 14.5, color: '#6B6B6B' }}>in this light</span>
            </div>
          </div>
        </section>
        <section className="card stat" aria-label="Best panel">
          <span className="ct">Best panel</span>
          <span className="cs">Highest output right now</span>
          <div style={{ marginTop: 'auto', paddingTop: 18 }}>
            <span className="big">
              {STATS.best.w}
              <span className="unit">W</span>
            </span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 12, flexWrap: 'wrap' }}>
              <span className="dup">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M12 19V6M6.5 11.5L12 6l5.5 5.5" />
                </svg>
              </span>
              <span style={{ fontSize: 14.5, color: '#6B6B6B' }}>
                {STATS.best.id} · {STATS.best.roof}
              </span>
            </div>
          </div>
        </section>
        <section className="card stat" aria-label="Weakest panel">
          <span className="ct">Weakest panel</span>
          <span className="cs">Lowest output right now</span>
          <div style={{ marginTop: 'auto', paddingTop: 18 }}>
            <span className="big">
              {STATS.worst.w}
              <span className="unit">W</span>
            </span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 12, flexWrap: 'wrap' }}>
              <span className="ddn">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
                  <path d="M12 6v7.5M12 18v.2" />
                </svg>
              </span>
              <span style={{ fontSize: 14.5, color: '#6B6B6B' }}>{STATS.worst.id} · likely hot spot</span>
            </div>
          </div>
        </section>
        <section className="card stat" aria-label="Panels below 85 percent">
          <span className="ct">Below 85% of expected</span>
          <span className="cs">Panels worth a look</span>
          <div style={{ marginTop: 'auto', paddingTop: 18 }}>
            <span className="big">
              {STATS.low}
              <span className="unit">of 300</span>
            </span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 12, flexWrap: 'wrap' }}>
              <span className="mini">3 issues</span>
              <span style={{ fontSize: 14.5, color: '#6B6B6B' }}>2 soiled strings, 1 panel</span>
            </div>
          </div>
        </section>
      </div>

      <section className="card" aria-label="Panel map">
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-start', justifyContent: 'space-between', gap: '12px 24px' }}>
          <div>
            <div className="ct">Panel map</div>
            <div className="cs">Every panel, laid out by roof and string. Colour shows output against what the panel should make in this light.</div>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '12px 16px' }}>
            <div className="seg" role="tablist" aria-label="Measure">
              {MODES.map((m) => (
                <button
                  key={m[0]}
                  role="tab"
                  className={mode === m[0] ? 'segb on' : 'segb'}
                  aria-selected={mode === m[0]}
                  onClick={() => setMode(m[0])}
                >
                  {m[1]}
                </button>
              ))}
            </div>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 10, fontSize: 14.5 }}>
              Values
              <button
                className={vals ? 'swt on' : 'swt'}
                role="switch"
                aria-checked={vals}
                aria-label="Show values on panels"
                onClick={() => setVals((v) => !v)}
              ></button>
            </span>
          </div>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px 18px', marginTop: 16 }}>
          <span className="lgs"><i className="b5"></i>102% and up</span>
          <span className="lgs"><i className="b4"></i>98–102%</span>
          <span className="lgs"><i className="b3"></i>94–98%</span>
          <span className="lgs"><i className="b2"></i>85–94%</span>
          <span className="lgs"><i className="b1"></i>70–85%</span>
          <span className="lgs"><i className="b0"></i>Under 70%</span>
        </div>
        <div style={{ overflowX: 'auto', marginTop: 18 }}>
          <div className="pmap" style={{ minWidth: 1000 }}>
            {roofs.map((rf) => (
              <Fragment key={rf.name}>
                <div className="rhead">
                  <span>{rf.name}</span>
                  <span className="tnum">{rf.total}</span>
                </div>
                {rf.rows.map((r) => (
                  <div className="prow" key={r.id}>
                    <div className="plab">
                      <b>{r.id}</b>
                      <span>{r.total}</span>
                    </div>
                    <div className="pgrid">
                      {r.panels.map((pp) => (
                        <button
                          key={pp.key}
                          className={pp.cls}
                          onClick={() => setSelKey(pp.key)}
                          aria-pressed={pp.sel}
                          aria-label={pp.aria}
                          title={pp.aria}
                        >
                          {pp.label}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </Fragment>
            ))}
          </div>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '12px 24px', marginTop: 24 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            <span className={sel.swCls} style={{ width: 30, height: 30, borderRadius: 8, display: 'inline-block', flex: 'none' }}></span>
            <span style={{ fontSize: 20, fontWeight: 500 }}>{sel.id}</span>
            <span style={{ fontSize: 15, color: '#4D4D4D' }}>{sel.where}</span>
            <span className={sel.stCls}>{sel.status}</span>
          </div>
          {hasAction && (
            <button className={actCls} onClick={act}>
              {actLabel}
            </button>
          )}
        </div>
        <div className="fs" style={{ gridTemplateColumns: 'repeat(6, minmax(0, 1fr))', marginTop: 14 }}>
          <div className="fc"><div className="fl">Output now</div><div className="fv">{sel.w} W</div></div>
          <div className="fc"><div className="fl">vs expected</div><div className="fv" style={{ color: sel.vsColor }}>{sel.vs}</div></div>
          <div className="fc"><div className="fl">Today</div><div className="fv">{sel.kwh} kWh</div></div>
          <div className="fc"><div className="fl">Panel temp</div><div className="fv" style={{ color: sel.tColor }}>{sel.temp} °C</div></div>
          <div className="fc"><div className="fl">Voltage</div><div className="fv">{sel.v} V</div></div>
          <div className="fc"><div className="fl">Current</div><div className="fv">{sel.a} A</div></div>
        </div>
        <p className="why"><b>Why:</b> {why}</p>
      </section>

      <section className="card" aria-label="Panels to check">
        <div className="ct">Panels to check</div>
        <div className="cs">Issues the panel map found, worst first. Pick one to find it on the map.</div>
        <div style={{ overflowX: 'auto', marginTop: 12 }}>
          <table className="t" style={{ minWidth: 960 }}>
            <thead>
              <tr>
                <th scope="col" style={{ width: '17%' }}>Panels</th>
                <th scope="col" style={{ width: '17%' }}>Issue</th>
                <th scope="col" style={{ width: '12%' }}>Output now</th>
                <th scope="col" style={{ width: '11%' }}>vs expected</th>
                <th scope="col" style={{ width: '10%' }}>Temp</th>
                <th scope="col" style={{ width: '14%' }}>Since</th>
                <th scope="col" style={{ width: '19%' }}>
                  <span style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)' }}>Action</span>
                </th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <th scope="row">
                  <button className="rowbtn" onClick={() => setSelKey('S-03:7')} aria-label="Show S-03 panel 7 on the map">
                    <div className="rid" style={{ fontSize: 15, color: '#0A0A0A', fontWeight: 500 }}>S-03 · #7</div>
                    <div className="sub2">South roof · 1 panel</div>
                  </button>
                </th>
                <td><span className="chip cp">Likely hot spot</span></td>
                <td>182 W</td>
                <td style={{ color: '#C62533' }}>−39%</td>
                <td style={{ color: '#C62533' }}>58 °C</td>
                <td>Thu 10 Dec</td>
                <td style={{ textAlign: 'right', paddingRight: 0 }}>
                  <button className={ticket ? 'lnk' : 'pg'} onClick={toggleTicket}>
                    {ticket ? 'Ticket created · undo' : 'Create repair ticket'}
                  </button>
                </td>
              </tr>
              <tr>
                <th scope="row">
                  <button className="rowbtn" onClick={() => setSelKey('S-07:12')} aria-label="Show S-07 on the map">
                    <div className="rid" style={{ fontSize: 15, color: '#0A0A0A', fontWeight: 500 }}>S-07 · all 25</div>
                    <div className="sub2">Annex roof</div>
                  </button>
                </th>
                <td><span className={s07.stCls}>{s07.status}</span></td>
                <td>224 W avg</td>
                <td style={{ color: '#C62533' }}>−24%</td>
                <td>39 °C</td>
                <td>Mid November</td>
                <td style={{ textAlign: 'right', paddingRight: 0 }}>
                  <button className={s07.cls} onClick={s07.act}>{s07.label}</button>
                </td>
              </tr>
              <tr>
                <th scope="row">
                  <button className="rowbtn" onClick={() => setSelKey('S-08:12')} aria-label="Show S-08 on the map">
                    <div className="rid" style={{ fontSize: 15, color: '#0A0A0A', fontWeight: 500 }}>S-08 · all 25</div>
                    <div className="sub2">Annex roof</div>
                  </button>
                </th>
                <td><span className={s08.stCls}>{s08.status}</span></td>
                <td>236 W avg</td>
                <td style={{ color: '#C62533' }}>−20%</td>
                <td>39 °C</td>
                <td>Mid November</td>
                <td style={{ textAlign: 'right', paddingRight: 0 }}>
                  <button className={s08.cls} onClick={s08.act}>{s08.label}</button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <p className="why"><b>Why:</b> the string view can’t see S-03 #7. Its string still reads 0% against expected because the other 24 panels cover most of the gap.</p>
      </section>
    </Shell>
  )
}
