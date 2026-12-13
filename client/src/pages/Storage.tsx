import { useState } from 'react'
import Shell from '../components/Shell'

const PAST = [-20, 0, 0, 0, 0, 0, 0, 0, 0, 7, 8, 6, 30]
const PAST_IMPORT = [2, 22, 22, 22, 22, 22, 24, 21, 11, 0, 0, 0, 0]
const CHARGE: Record<number, number> = { 13: 30, 14: 26, 15: 10 }
const DEMAND: Record<number, number> = { 16: 8, 17: 24, 18: 32, 19: 30, 20: 28, 21: 26, 22: 24, 23: 22 }
const CAP = 200
const PXPCT = 2.4

function pad(n: number): string {
  return (n < 10 ? '0' : '') + n
}

function clock(t: number | null): string {
  const m = Math.round(((t ?? 0) * 60) / 5) * 5
  return pad(Math.floor(m / 60)) + ':' + pad(m % 60)
}

interface Sim {
  end: number[]
  start: number[]
  imp: number[]
  lasts: number | null
  dis: number
}

function simulate(F: number): Sim {
  let soc = 60
  const end: number[] = []
  const imp: number[] = []
  const start: number[] = []
  let lasts: number | null = null
  let dis = 0
  for (let h = 0; h < 24; h++) {
    start.push(soc)
    if (h <= 12) {
      soc += PAST[h]
      imp.push(PAST_IMPORT[h])
    } else if (CHARGE[h] !== undefined) {
      soc += CHARGE[h]
      imp.push(0)
    } else {
      const d = DEMAND[h]
      const room = Math.max(0, soc - F)
      const take = Math.min(d, room)
      if (take < d && lasts === null) lasts = h + take / d
      soc -= take
      dis += take
      imp.push(d - take)
    }
    end.push(soc)
  }
  return { end, start, imp, lasts, dis }
}

const BASE = simulate(40)

interface Seg {
  cls: string
  h: string | number
}

interface Col {
  h: number
  cls: string
  sel: boolean
  lab: string
  segs: Seg[]
  tipB: number
  tipCls: string
  tipSpan: string
  tipVal: string
  aria: string
}

export default function Storage() {
  const [floor, setFloor] = useState(20)
  const [hour, setHour] = useState(13)

  const F = (floor * CAP) / 100
  const sim = simulate(F)
  const nowLevel = 111

  const cols: Col[] = []
  for (let h = 0; h < 24; h++) {
    const sel = hour === h
    const level = h === 13 ? nowLevel : sim.end[h]
    const pct = (level / CAP) * 100
    const H = Math.max(8, Math.round(pct * PXPCT))
    const cls = sel ? 'qs k' : 'qs g'
    let segs: Seg[]
    if (h > 13 && H > 30) {
      const n = Math.max(2, Math.round((H + 4) / 58))
      const ph = ((H - 4 * (n - 1)) / n).toFixed(1)
      segs = []
      for (let k = 0; k < n; k++) segs.push({ cls, h: ph })
    } else {
      segs = [{ cls, h: H }]
    }
    const span = pad(h) + ':00–' + pad((h + 1) % 24) + ':00' + (h === 13 ? ' · now' : h > 13 ? ' · forecast' : '')
    cols.push({
      h,
      cls: sel ? 'col on' : 'col',
      sel,
      lab: pad(h),
      segs,
      tipB: Math.max(H - 64, 16),
      tipCls: h >= 20 ? 'tip2 l' : 'tip2 r',
      tipSpan: span,
      tipVal: Math.round(pct) + '%',
      aria: span + ', ' + Math.round(pct) + ' percent charged',
    })
  }

  const hr = hour
  const endL = hr === 13 ? nowLevel : sim.end[hr]
  const change = Math.round(endL - sim.start[hr])
  const atFloor = Math.round(sim.start[hr]) <= F && change === 0
  const flow = change > 0 ? 'Charging from solar' : change < 0 ? 'Covering site load' : atFloor ? 'Idle at the floor' : 'Idle'
  let why: string
  if (hr === 0) why = 'Covered the site until it reached the 20% floor at 00:55, then the grid took over.'
  else if (hr <= 8) why = 'At the 20% floor, so the grid covered the site until solar picked up.'
  else if (hr <= 11) why = 'Solar ran ahead of site load, and the surplus charged the battery.'
  else if (hr === 12) why = 'Clear sky. The battery charged at its 30 kW limit and the rest was exported.'
  else if (hr === 13) why = 'In progress. Charging at the 30 kW limit; 61% expected by 14:00.'
  else if (hr <= 15) why = 'Forecast. Still charging from the solar surplus, peaking at 79% at 15:00.'
  else if (sim.imp[hr] > 0 && sim.start[hr] > F)
    why = 'Forecast. The battery reaches the ' + floor + '% floor at about ' + clock(sim.lasts) + ', then the grid takes over.'
  else if (sim.imp[hr] > 0) why = 'Forecast. Held at the ' + floor + '% floor; the grid covers the site.'
  else why = 'Forecast. Solar is below site load, so the battery covers the gap.'

  const facts = [
    { l: hr === 13 ? 'Hour · now' : hr > 13 ? 'Hour · forecast' : 'Hour', v: pad(hr) + ':00–' + pad((hr + 1) % 24) + ':00' },
    { l: hr === 13 ? 'Level now' : 'Level at end', v: Math.round((endL / CAP) * 100) + '% · ' + Math.round(endL) + ' kWh' },
    { l: 'Change', v: (change > 0 ? '+' : change < 0 ? '−' : '') + Math.abs(change) + ' kWh' },
    { l: 'What it did', v: flow },
    { l: 'Grid import', v: Math.round(sim.imp[hr]) + ' kWh' },
  ]

  const extra = Math.round(BASE.dis - sim.dis)
  const floorNote =
    extra > 0
      ? 'Keeps ' + Math.round(F) + ' kWh for outages, but buys ' + extra + ' kWh more from the grid tonight (about $' + (extra * 0.21).toFixed(2) + ').'
      : 'Keeps 40 kWh for outages and uses the most solar after dark.'
  const floors = [20, 30, 40].map((v) => ({
    v,
    label: v + '%',
    on: floor === v,
    cls: floor === v ? 'segb on' : 'segb',
  }))
  const floorPct = floor
  const floorPx = Math.round(floor * PXPCT)
  const lasts = clock(sim.lasts)

  return (
    <Shell>
      <div className="ph">
        <div><div className="d">Saturday, 12 December 2026</div><h1>Storage</h1></div>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 10, height: 46, padding: '0 20px 0 16px', borderRadius: 23, background: '#FFFFFF', fontSize: 15.5, whiteSpace: 'nowrap' }}><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="7" width="16" height="10" rx="2.5"></rect><path d="M21 10.5v3"></path></svg>200 kWh LFP battery</span>
      </div>

      <div className="hrow">
        <section className="card" aria-label="Battery now" style={{ flex: '1.75 1 520px', display: 'flex', flexDirection: 'column' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
            <span className="ct">Battery now</span>
            <span className="mini"><span className="ldot"></span>Live · 13:40</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginTop: 18, flexWrap: 'wrap' }}>
            <span className="big">56<span className="unit">%</span></span>
            <span className="mini">111 of 200 kWh</span>
          </div>
          <div style={{ marginTop: 16 }}><span className="dchip"><span className="dup"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 19V6M6.5 11.5L12 6l5.5 5.5"></path></svg></span>Charging from solar at its 30 kW limit</span></div>
          <div className="fs" style={{ gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', marginTop: 20 }}>
            <div className="fc"><div className="fl">Power</div><div className="fv">+30.0 kW</div></div>
            <div className="fc"><div className="fl">Peaks today</div><div className="fv">79% at 15:00</div></div>
            <div className="fc"><div className="fl">Lasts until · {floorPct}% floor</div><div className="fv">about {lasts}</div></div>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '12px 16px', marginTop: 'auto', paddingTop: 22 }}>
            <span style={{ fontSize: 15 }}>Reserve floor</span>
            <div className="seg" role="radiogroup" aria-label="Reserve floor">
              {floors.map((fl) => (
                <button key={fl.v} role="radio" className={fl.cls} aria-checked={fl.on} onClick={() => setFloor(fl.v)}>{fl.label}</button>
              ))}
            </div>
            <span style={{ fontSize: 14, color: '#6B6B6B', flex: '1 1 240px', lineHeight: 1.4 }}>{floorNote}</span>
          </div>
        </section>

        <div style={{ flex: '1 1 300px', display: 'flex', flexDirection: 'column', gap: 16 }}>
          <section className="card stat" aria-label="Battery health" style={{ flex: '1 1 auto', minHeight: 0 }}>
            <span className="ct">Health</span>
            <span className="cs">Capacity left vs new</span>
            <div style={{ marginTop: 'auto', paddingTop: 18 }}>
              <span className="big">97<span className="unit">%</span></span>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 12, flexWrap: 'wrap' }}><span className="dup"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"></path></svg></span><span style={{ fontSize: 14.5, color: '#6B6B6B' }}>412 cycles since March 2022</span></div>
            </div>
          </section>

          <section className="card stat" aria-label="Cell temperature" style={{ flex: '1 1 auto', minHeight: 0 }}>
            <span className="ct">Cell temperature</span>
            <span className="cs">Warmest cell right now</span>
            <div style={{ marginTop: 'auto', paddingTop: 18 }}>
              <span className="big">24<span className="unit">°C</span></span>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 12, flexWrap: 'wrap' }}><span className="dup"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"></path></svg></span><span style={{ fontSize: 14.5, color: '#6B6B6B' }}>Within the 15–35 °C range</span></div>
            </div>
          </section>
        </div>
      </div>

      <section className="card" aria-label="Charge level today">
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-start', justifyContent: 'space-between', gap: '12px 24px' }}>
          <div>
            <div className="ct">Charge level today</div>
            <div className="cs">Level at the end of each hour. Pick an hour to see what the battery did.</div>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px 18px', paddingTop: 4 }}>
            <span className="lg"><span style={{ width: 12, height: 16, borderRadius: 6, background: '#E5E5E5' }}></span>Recorded</span>
            <span className="lg"><span style={{ display: 'inline-flex', flexDirection: 'column', gap: 3 }}><span style={{ width: 12, height: 6, borderRadius: 3, background: '#BDBDBD' }}></span><span style={{ width: 12, height: 6, borderRadius: 3, background: '#BDBDBD' }}></span></span>Forecast</span>
            <span className="lg"><span style={{ width: 12, height: 16, borderRadius: 6, background: '#0A0A0A' }}></span>Selected hour</span>
            <span className="lg"><span style={{ width: 18, borderTop: '1.5px dashed #E5484D' }}></span>Reserve floor</span>
          </div>
        </div>
        <div style={{ overflowX: 'auto', marginTop: 18 }}>
          <div style={{ display: 'flex', gap: 12, minWidth: 900 }}>
            <div style={{ position: 'relative', width: 52, flex: 'none', height: 300 }}>
              <span className="yl" style={{ bottom: 0 }}>0%</span>
              <span className="yl" style={{ bottom: 60 }}>25%</span>
              <span className="yl" style={{ bottom: 120 }}>50%</span>
              <span className="yl" style={{ bottom: 180 }}>75%</span>
              <span className="yl" style={{ bottom: 240 }}>100%</span>
            </div>
            <div style={{ position: 'relative', flex: 1, minWidth: 0 }}>
              <div style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 300, pointerEvents: 'none' }}>
                <span className="gl" style={{ bottom: 0 }}></span><span className="gl" style={{ bottom: 60 }}></span><span className="gl" style={{ bottom: 120 }}></span><span className="gl" style={{ bottom: 180 }}></span><span className="gl" style={{ bottom: 240 }}></span>
                <span className="floor" style={{ bottom: floorPx }}><span className="floorl">{floorPct}% floor</span></span>
              </div>
              <div style={{ position: 'relative', display: 'flex' }}>
                {cols.map((c) => (
                  <button key={c.h} className={c.cls} onClick={() => setHour(c.h)} aria-pressed={c.sel} aria-label={c.aria} title={c.aria}>
                    <span className="plot" style={{ display: 'block', height: 300 }}>
                      <span className="qrow" style={{ justifyContent: 'center', padding: 0 }}><span className="q w12">{c.segs.map((sg, i) => (<span key={i} className={sg.cls} style={{ height: sg.h + 'px' }}></span>))}</span></span>
                      {c.sel && <span className={c.tipCls} style={{ bottom: c.tipB }}><small>{c.tipSpan}</small>{c.tipVal}</span>}
                    </span>
                    <span className="xl">{c.lab}</span>
                  </button>
                ))}
                <span className="nowl" style={{ left: '56.94%', height: 300 }}></span>
                <span className="nowc" style={{ left: '56.94%' }}>Now · 13:40</span>
              </div>
            </div>
          </div>
        </div>
        <div className="fs" style={{ gridTemplateColumns: 'repeat(5, minmax(0, 1fr))', marginTop: 20 }}>
          {facts.map((f) => (<div key={f.l} className="fc"><div className="fl">{f.l}</div><div className="fv">{f.v}</div></div>))}
        </div>
        <p className="why"><b>Why:</b> {why}</p>
      </section>

      <section className="card" aria-label="Battery units">
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-start', justifyContent: 'space-between', gap: '12px 24px' }}>
          <div>
            <div className="ct">Battery units</div>
            <div className="cs">Four 50 kWh modules in two racks, charging together. Cell spread is the gap between the highest and lowest cell.</div>
          </div>
          <span className="mini">4 units · 200 kWh</span>
        </div>
        <div style={{ overflowX: 'auto', marginTop: 12 }}>
          <table className="t" style={{ minWidth: 900 }}>
            <thead>
              <tr>
                <th scope="col" style={{ width: '18%' }}>Unit</th>
                <th scope="col" style={{ width: '18%' }}>Charge</th>
                <th scope="col" style={{ width: '11%' }}>Stored</th>
                <th scope="col" style={{ width: '10%' }}>Power</th>
                <th scope="col" style={{ width: '9%' }}>Temp</th>
                <th scope="col" style={{ width: '9%' }}>Health</th>
                <th scope="col" style={{ width: '10%' }}>Cell spread</th>
                <th scope="col" style={{ width: '15%' }}>Status</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <th scope="row"><div style={{ fontWeight: 500, color: '#0A0A0A', fontSize: 15 }}>Unit A</div><div className="sub2">Rack 1 · 50 kWh</div></th>
                <td><div style={{ display: 'flex', alignItems: 'center', gap: 12 }}><span className="trk" style={{ width: 96 }}><span style={{ width: '57%', background: '#0A0A0A' }}></span></span><span>57%</span></div></td>
                <td>28.4 kWh</td>
                <td>+7.6 kW</td>
                <td>23 °C</td>
                <td>98%</td>
                <td>8 mV</td>
                <td><span className="chip cn"><span className="ldot"></span>Normal</span></td>
              </tr>
              <tr>
                <th scope="row"><div style={{ fontWeight: 500, color: '#0A0A0A', fontSize: 15 }}>Unit B</div><div className="sub2">Rack 1 · 50 kWh</div></th>
                <td><div style={{ display: 'flex', alignItems: 'center', gap: 12 }}><span className="trk" style={{ width: 96 }}><span style={{ width: '55%', background: '#0A0A0A' }}></span></span><span>55%</span></div></td>
                <td>27.6 kWh</td>
                <td>+7.4 kW</td>
                <td>24 °C</td>
                <td>97%</td>
                <td>11 mV</td>
                <td><span className="chip cn"><span className="ldot"></span>Normal</span></td>
              </tr>
              <tr>
                <th scope="row"><div style={{ fontWeight: 500, color: '#0A0A0A', fontSize: 15 }}>Unit C</div><div className="sub2">Rack 2 · 50 kWh</div></th>
                <td><div style={{ display: 'flex', alignItems: 'center', gap: 12 }}><span className="trk" style={{ width: 96 }}><span style={{ width: '56%', background: '#0A0A0A' }}></span></span><span>56%</span></div></td>
                <td>27.9 kWh</td>
                <td>+7.6 kW</td>
                <td>22 °C</td>
                <td>96%</td>
                <td style={{ color: '#C62533' }}>24 mV</td>
                <td><span className="chip cgy">Balancing tonight</span></td>
              </tr>
              <tr>
                <th scope="row"><div style={{ fontWeight: 500, color: '#0A0A0A', fontSize: 15 }}>Unit D</div><div className="sub2">Rack 2 · 50 kWh</div></th>
                <td><div style={{ display: 'flex', alignItems: 'center', gap: 12 }}><span className="trk" style={{ width: 96 }}><span style={{ width: '54%', background: '#0A0A0A' }}></span></span><span>54%</span></div></td>
                <td>27.1 kWh</td>
                <td>+7.4 kW</td>
                <td>23 °C</td>
                <td>97%</td>
                <td>9 mV</td>
                <td><span className="chip cn"><span className="ldot"></span>Normal</span></td>
              </tr>
            </tbody>
            <tfoot>
              <tr>
                <th scope="row" style={{ textAlign: 'left', fontWeight: 500, color: '#0A0A0A', height: 56, padding: 0 }}>All units</th>
                <td style={{ fontWeight: 500, height: 56 }}>56%</td>
                <td style={{ fontWeight: 500, height: 56 }}>111.0 kWh</td>
                <td style={{ fontWeight: 500, height: 56 }}>+30.0 kW</td>
                <td style={{ fontWeight: 500, height: 56 }}>24 °C max</td>
                <td style={{ fontWeight: 500, height: 56 }}>97%</td>
                <td style={{ height: 56 }}><br /></td>
                <td style={{ height: 56 }}><br /></td>
              </tr>
            </tfoot>
          </table>
        </div>
        <p className="why"><b>Why:</b> Unit C’s cells have drifted 24 mV apart, more than the 20 mV target. It will rebalance tonight once it reaches the floor. Nothing to do unless it happens again.</p>
      </section>

      <div className="hrow">
        <section className="card" aria-label="Recent sessions" style={{ flex: '1.55 1 620px' }}>
          <div className="ct">Recent sessions</div>
          <div className="cs">Each charge or discharge run, newest first</div>
          <div style={{ overflowX: 'auto', marginTop: 12 }}>
            <table className="t" style={{ minWidth: 700 }}>
              <thead>
                <tr>
                  <th scope="col" style={{ width: '18%' }}>When</th>
                  <th scope="col" style={{ width: '18%' }}>Type</th>
                  <th scope="col" style={{ width: '14%' }}>Energy</th>
                  <th scope="col" style={{ width: '16%' }}>Level</th>
                  <th scope="col" style={{ width: '15%' }}>Duration</th>
                  <th scope="col" style={{ width: '19%' }}>Source or use</th>
                </tr>
              </thead>
              <tbody>
                <tr><th scope="row"><div style={{ fontWeight: 500 }}>Today</div><div className="sub2">09:20 – now</div></th><td><span className="chip cg">Charging</span></td><td>+71 kWh</td><td>20% → 56%</td><td>4 h 20 min</td><td>Solar surplus</td></tr>
                <tr><th scope="row"><div style={{ fontWeight: 500 }}>Today</div><div className="sub2">00:00 – 00:55</div></th><td><span className="chip cgy">Discharging</span></td><td>−20 kWh</td><td>30% → 20%</td><td>55 min</td><td>Site load</td></tr>
                <tr><th scope="row"><div style={{ fontWeight: 500 }}>Fri 11 Dec</div><div className="sub2">15:45 – 23:59</div></th><td><span className="chip cgy">Discharging</span></td><td>−122 kWh</td><td>91% → 30%</td><td>8 h 14 min</td><td>Site load</td></tr>
                <tr><th scope="row"><div style={{ fontWeight: 500 }}>Fri 11 Dec</div><div className="sub2">09:05 – 15:45</div></th><td><span className="chip cg">Charging</span></td><td>+142 kWh</td><td>20% → 91%</td><td>6 h 40 min</td><td>Solar surplus</td></tr>
                <tr><th scope="row"><div style={{ fontWeight: 500 }}>Thu 10 Dec</div><div className="sub2">15:50 – 21:05</div></th><td><span className="chip cgy">Discharging</span></td><td>−138 kWh</td><td>89% → 20%</td><td>5 h 15 min</td><td>Site load</td></tr>
                <tr><th scope="row"><div style={{ fontWeight: 500 }}>Thu 10 Dec</div><div className="sub2">09:10 – 15:50</div></th><td><span className="chip cg">Charging</span></td><td>+138 kWh</td><td>20% → 89%</td><td>6 h 40 min</td><td>Solar surplus</td></tr>
              </tbody>
            </table>
          </div>
        </section>

        <section className="card" aria-label="Battery details" style={{ flex: '1 1 380px' }}>
          <div className="ct">Battery details</div>
          <div className="cs">Installed March 2022 with the array</div>
          <div className="flist" style={{ marginTop: 10 }}>
            <div className="frow"><span>Chemistry</span><span>LFP</span></div>
            <div className="frow"><span>Usable capacity</span><span>200 kWh · 4 × 50 kWh</span></div>
            <div className="frow"><span>Charge / discharge limit</span><span>30 kW / 40 kW</span></div>
            <div className="frow"><span>Round-trip efficiency</span><span>94%</span></div>
            <div className="frow"><span>Cycles</span><span>412 of 6,000 warranted</span></div>
            <div className="frow"><span>Warranty</span><span>Until March 2032</span></div>
            <div className="frow"><span>Firmware</span><span>4.2.1 · up to date</span></div>
          </div>
        </section>
      </div>
    </Shell>
  )
}
