import { useState } from 'react'
import { Link } from 'react-router-dom'
import Shell from '../components/Shell'

type DayRow = [number, number, number, string, string, string, string]
type MonthRow = [string, string, number, number, number, number, number]
type Seg = { cls: string; h: number }
type Period = 'day' | 'month'

const DAYS: DayRow[] = [
  [1, 598, 628, '89.1 kW', '8.9 h', 'Clear', 'Clear all day; output within 5% of forecast.'],
  [2, 612, 631, '90.4 kW', '9.1 h', 'Clear', 'Clear all day; output within 3% of forecast.'],
  [3, 571, 626, '86.0 kW', '8.3 h', 'Light haze', 'Haze trimmed the midday peak; 9% under forecast.'],
  [4, 488, 628, '71.2 kW', '6.4 h', 'Afternoon cloud', 'Cloud from 13:00 cut the afternoon peak. All strings dropped together, so this was weather.'],
  [5, 604, 630, '89.7 kW', '8.9 h', 'Clear', 'Clear all day; output within 4% of forecast.'],
  [6, 621, 634, '90.8 kW', '9.2 h', 'Clear', 'Best day of the month so far, 2% under forecast.'],
  [7, 590, 632, '88.5 kW', '8.7 h', 'Clear', 'Clear; S-07 and S-08 were already 18% behind the other strings.'],
  [8, 455, 633, '64.3 kW', '5.9 h', 'Rain until 11:00', 'Rain until 11:00 kept the morning flat; the afternoon ran close to forecast.'],
  [9, 566, 635, '87.2 kW', '8.2 h', 'Light haze', 'Haze through the morning; 11% under forecast.'],
  [10, 603, 636, '89.9 kW', '8.9 h', 'Clear', 'Clear; 5% under forecast, mostly from the two soiled strings.'],
  [11, 584, 637, '88.8 kW', '8.6 h', 'Clear', 'Clear; 8% under forecast. Soiling on S-07 and S-08 is now the biggest gap.'],
  [12, 364, 638, '90.2 kW', '5.1 h so far', 'Cloud 10:05–11:50', 'In progress. A cloud band cut the late morning; about 587 kWh expected by sunset.'],
]
const FUTURE = [631, 634, 630, 633, 635, 629, 632, 636, 630, 633, 634, 628, 632, 635, 631, 630, 633, 629, 633]
const REST = 223
const WD = ['Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun', 'Mon']
const MONTHS: MonthRow[] = [
  ['Jan', 'January', 18.4, 16.7, 1.7, 3626, 82], ['Feb', 'February', 17.6, 16.2, 1.4, 3500, 82],
  ['Mar', 'March', 18.9, 17.2, 1.7, 3731, 83], ['Apr', 'April', 17.2, 16.0, 1.2, 3444, 82],
  ['May', 'May', 15.6, 14.8, 0.8, 3164, 81], ['Jun', 'June', 13.1, 12.6, 0.5, 2681, 80],
  ['Jul', 'July', 12.2, 11.8, 0.4, 2506, 80], ['Aug', 'August', 12.6, 12.1, 0.5, 2576, 80],
  ['Sep', 'September', 13.4, 12.7, 0.7, 2716, 81], ['Oct', 'October', 15.8, 14.7, 1.1, 3164, 82],
  ['Nov', 'November', 17.1, 15.7, 1.4, 3395, 82], ['Dec', 'December', 6.7, 6.5, 0.2, 1379, 80],
]
const DEC_FORECAST = 18.9
const KPX = 240 / 700

function money(n: number): string { return '$' + n.toLocaleString('en-US') }
function segsFor(H: number, cls: string): Seg[] {
  const n = Math.max(2, Math.round((H + 4) / 58))
  const ph = Number(((H - 4 * (n - 1)) / n).toFixed(1))
  const out: Seg[] = []
  for (let k = 0; k < n; k++) out.push({ cls, h: ph })
  return out
}

type DCol = {
  cls: string; sel: boolean; lab: string; segs: Seg[]; dip: boolean; showDip: boolean
  dipLab: string; dipLong: string; chipB: number; tipB: number; tipSpan: string; tipVal: string
  tipCls: string; aria: string
}
type MCol = {
  cls: string; sel: boolean; lab: string; blocks: Seg[]; tipB: number; tipCls: string
  tip: string; tipSub: string; aria: string
}

const INVERTER_TH: React.CSSProperties = { fontWeight: 500, color: '#0A0A0A', fontSize: 15 }
const FOOT_TD: React.CSSProperties = { fontWeight: 500, height: 56 }

export default function Production() {
  const [period, setPeriod] = useState<Period>('day')
  const [day, setDay] = useState(11)
  const [month, setMonth] = useState(11)

  const isDay = period === 'day'

  const dcols: DCol[] = []
  for (let i = 0; i < 31; i++) {
    const d = i + 1
    const sel = day === i
    const cls = sel ? 'qs k' : 'qs g'
    let segs: Seg[]
    let top: number
    let dip = false
    let dipPct = 0
    let val: string
    let span: string
    const wd = WD[i % 7]
    if (i < 12) {
      const o = DAYS[i]
      const H = Math.round(o[1] * KPX)
      dip = i < 11 && o[1] / o[2] < 0.8
      dipPct = Math.round((1 - o[1] / o[2]) * 100)
      if (i === 11) {
        const H2 = Math.round(REST * KPX) - 4
        segs = [{ cls, h: H }].concat(segsFor(H2, cls))
        top = H + 4 + H2
        val = o[1] + ' kWh'
        span = wd + ' ' + d + ' Dec · so far'
      } else {
        segs = [{ cls, h: H }]
        top = H
        val = o[1] + ' kWh'
        span = wd + ' ' + d + ' Dec'
      }
    } else {
      const f = FUTURE[i - 12]
      const HF = Math.round(f * KPX)
      segs = segsFor(HF, cls)
      top = HF
      val = f + ' kWh'
      span = wd + ' ' + d + ' Dec · forecast'
    }
    dcols.push({
      cls: sel ? 'col on' : 'col', sel, lab: String(d), segs,
      dip, showDip: dip && !sel, dipLab: '−' + dipPct + '%', dipLong: dipPct + '% below forecast',
      chipB: top + 10, tipB: Math.max(top - 64, 16),
      tipSpan: span, tipVal: val, tipCls: i >= 26 ? 'tip2 l' : 'tip2 r',
      aria: span + ', ' + val + (dip ? ', ' + dipPct + ' percent below forecast' : ''),
    })
  }

  const mcols: MCol[] = MONTHS.map((m, i) => {
    const sel = month === i
    const isDec = i === 11
    const showEx = m[4] >= 0.5
    const blocks: Seg[] = [{ cls: 'mb ' + (sel ? 'mk' : 'mg'), h: Math.round((showEx ? m[3] : m[2]) * 12) }]
    if (showEx) blocks.push({ cls: 'mb mg2', h: Math.max(10, Math.round(m[4] * 12) - 4) })
    if (isDec) blocks.push({ cls: 'mb ' + (sel ? 'mhk' : 'mh'), h: Math.round((DEC_FORECAST - m[2]) * 12) - 4 })
    let top = 0
    blocks.forEach((bk, k) => { top += bk.h + (k ? 4 : 0) })
    return {
      cls: sel ? 'col on' : 'col', sel, lab: m[0], blocks,
      tipB: top + 10, tipCls: i >= 10 ? 'tip tr' : 'tip', tip: m[2] + ' MWh',
      tipSub: isDec ? 'so far' : 'in ' + m[0],
      aria: m[1] + (isDec ? ', 12 days so far' : '') + ', ' + m[2] + ' megawatt hours produced',
    }
  })

  let facts: { l: string; v: string }[]
  let why: string
  if (isDay) {
    const di = day
    const dd = di + 1
    const wdn = WD[di % 7]
    if (di < 12) {
      const o = DAYS[di]
      facts = [
        { l: di === 11 ? 'Day · today' : 'Day', v: wdn + ' ' + dd + ' Dec' },
        { l: di === 11 ? 'Produced so far' : 'Produced', v: o[1] + ' kWh' },
        { l: 'Forecast', v: o[2] + ' kWh' },
        { l: 'Peak power', v: o[3] },
        { l: 'Sun hours', v: o[4] },
        { l: 'Weather', v: o[5] },
      ]
      why = o[6]
    } else {
      const f = FUTURE[di - 12]
      facts = [
        { l: 'Day · forecast', v: wdn + ' ' + dd + ' Dec' },
        { l: 'Expected output', v: f + ' kWh' },
        { l: 'Forecast', v: f + ' kWh' },
        { l: 'Peak power', v: '—' },
        { l: 'Sun hours', v: '—' },
        { l: 'Weather', v: 'Forecast: clear' },
      ]
      why = 'Forecast from the 14-day weather outlook and the last 30 days of output. It assumes S-07 and S-08 stay as they are.'
    }
  } else {
    const m = MONTHS[month]
    facts = [
      { l: month === 11 ? 'Month · so far' : 'Month', v: month === 11 ? 'Dec · 12 days' : m[1] },
      { l: 'Produced', v: m[2] + ' MWh' },
      { l: 'Used on site', v: m[3] + ' MWh' },
      { l: 'Exported', v: m[4] + ' MWh' },
      { l: 'Saved', v: money(m[5]) },
      { l: 'Performance ratio', v: m[6] + '%' },
    ]
    why = month === 11
      ? 'Twelve days in, with 18.9 MWh forecast for the month. The ratio is down from 82% in November because of soiling on S-07 and S-08.'
      : (m[6] >= 82 ? 'A strong month: long days and little cloud.' : 'Shorter, cloudier days. The ratio dips with heat and rain, not with equipment.')
  }

  const periods: { id: Period; label: string }[] = [
    { id: 'day', label: 'Days · December' },
    { id: 'month', label: 'Months · 2026' },
  ]
  const chartTitle = isDay ? 'Yield by day' : 'Yield by month'
  const chartSub = isDay ? 'December. Pick a day for its weather and peak.' : '2026. Hatched: forecast for the rest of December.'

  return (
    <Shell>
      <div className="ph">
        <div><div className="d">Saturday, 12 December 2026</div><h1>Production</h1></div>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 10, height: 46, padding: '0 20px 0 16px', borderRadius: 23, background: '#FFFFFF', fontSize: 15.5, whiteSpace: 'nowrap' }}><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z" /><circle cx="12" cy="10" r="2.3" /></svg>Westgate Depot · 120 kWp</span>
      </div>

      <div className="hrow">
        <section className="card stat" aria-label="December so far">
          <span className="ct">December so far</span>
          <span className="cs">1–12 Dec, today until 13:40</span>
          <div style={{ marginTop: 'auto', paddingTop: 18 }}>
            <span className="big">6.7<span className="unit">MWh</span></span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 12, flexWrap: 'wrap' }}><span className="ddn"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 8l5.5 6 3.5-3.5L19 16M19 16h-4.5M19 16v-4.5" /></svg></span><span className="pct">−8%</span><span style={{ fontSize: 14.5, color: '#6B6B6B' }}>vs 7.3 MWh forecast</span></div>
          </div>
        </section>
        <section className="card stat" aria-label="Performance ratio">
          <span className="ct">Performance ratio</span>
          <span className="cs">December, all strings</span>
          <div style={{ marginTop: 'auto', paddingTop: 18 }}>
            <span className="big">80<span className="unit">%</span></span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 12, flexWrap: 'wrap' }}><span className="dup"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg></span><span style={{ fontSize: 14.5, color: '#6B6B6B' }}>On target · 83% without INV-C</span></div>
          </div>
        </section>
        <section className="card stat" aria-label="Peak power today">
          <span className="ct">Peak power today</span>
          <span className="cs">Highest 1-minute reading</span>
          <div style={{ marginTop: 'auto', paddingTop: 18 }}>
            <span className="big">90.2<span className="unit">kW</span></span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 12, flexWrap: 'wrap' }}><span className="mini">12:24</span><span style={{ fontSize: 14.5, color: '#6B6B6B' }}>75% of 120 kWp</span></div>
          </div>
        </section>
        <section className="card stat" aria-label="Specific yield 2026">
          <span className="ct">Specific yield</span>
          <span className="cs">2026 so far, per kWp installed</span>
          <div style={{ marginTop: 'auto', paddingTop: 18 }}>
            <span className="big">1,488<span className="unit">kWh/kWp</span></span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 12, flexWrap: 'wrap' }}><span className="dup"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 16l5.5-6 3.5 3.5L19 8M19 8h-4.5M19 8v4.5" /></svg></span><span className="pct">+4%</span><span style={{ fontSize: 14.5, color: '#6B6B6B' }}>vs 1,431 in 2025</span></div>
          </div>
        </section>
      </div>

      <section className="card" aria-label={chartTitle}>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-start', justifyContent: 'space-between', gap: '12px 24px' }}>
          <div>
            <div className="ct">{chartTitle}</div>
            <div className="cs">{chartSub}</div>
          </div>
          <div className="seg" role="tablist" aria-label="Period">
            {periods.map((p) => (
              <button key={p.id} role="tab" className={period === p.id ? 'segb on' : 'segb'} aria-selected={period === p.id} onClick={() => setPeriod(p.id)}>{p.label}</button>
            ))}
          </div>
        </div>

        {isDay && (
          <>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px 18px', marginTop: 14 }}>
              <span className="lg"><span style={{ width: 10, height: 16, borderRadius: 5, background: '#E5E5E5' }} />Produced</span>
              <span className="lg"><span style={{ display: 'inline-flex', flexDirection: 'column', gap: 3 }}><span style={{ width: 10, height: 6, borderRadius: 3, background: '#BDBDBD' }} /><span style={{ width: 10, height: 6, borderRadius: 3, background: '#BDBDBD' }} /></span>Forecast</span>
              <span className="lg"><span style={{ width: 10, height: 16, borderRadius: 5, background: '#0A0A0A' }} />Selected day</span>
              <span className="lg"><span className="dipc" style={{ position: 'static', transform: 'none', height: 20, fontSize: 12, padding: '0 6px' }}>−22%</span>Below forecast</span>
            </div>
            <div style={{ overflowX: 'auto', marginTop: 10 }}>
              <div style={{ display: 'flex', gap: 12, minWidth: 900 }}>
                <div style={{ position: 'relative', width: 52, flex: 'none', height: 300 }}>
                  <span className="yl" style={{ bottom: 0 }}>0</span>
                  <span className="yl" style={{ bottom: 60 }}>175</span>
                  <span className="yl" style={{ bottom: 120 }}>350</span>
                  <span className="yl" style={{ bottom: 180 }}>525</span>
                  <span className="yl" style={{ bottom: 240 }}>700</span>
                  <span className="yl" style={{ bottom: 280, color: '#8A8A8A' }}>kWh</span>
                </div>
                <div style={{ position: 'relative', flex: 1, minWidth: 0 }}>
                  <div style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 300, pointerEvents: 'none' }}>
                    <span className="gl" style={{ bottom: 0 }} /><span className="gl" style={{ bottom: 60 }} /><span className="gl" style={{ bottom: 120 }} /><span className="gl" style={{ bottom: 180 }} /><span className="gl" style={{ bottom: 240 }} />
                  </div>
                  <div style={{ position: 'relative', display: 'flex' }}>
                    {dcols.map((c, i) => (
                      <button key={c.lab} className={c.cls} onClick={() => setDay(i)} aria-pressed={c.sel} aria-label={c.aria} title={c.aria}>
                        <span className="plot" style={{ display: 'block', height: 300 }}>
                          <span className="qrow" style={{ justifyContent: 'center', padding: 0 }}><span className="q w10">{c.segs.map((sg, k) => (<span key={k} className={sg.cls} style={{ height: sg.h + 'px' }} />))}</span></span>
                          {c.showDip && <span className="dipc" style={{ bottom: c.chipB }}>{c.dipLab}</span>}
                          {c.sel && <span className={c.tipCls} style={{ bottom: c.tipB }}><small>{c.tipSpan}</small>{c.tipVal}{c.dip && <em>{c.dipLong}</em>}</span>}
                        </span>
                        <span className="xl">{c.lab}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </>
        )}

        {!isDay && (
          <>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px 18px', marginTop: 14 }}>
              <span className="lg"><span className="sw" style={{ background: '#E6E6E6' }} />Used on site</span>
              <span className="lg"><span className="sw" style={{ background: '#F0F0F0', boxShadow: 'inset 0 0 0 1px #E2E2E2' }} />Exported</span>
              <span className="lg"><span className="sw mh" style={{ boxShadow: 'inset 0 0 0 1px #E2E2E2' }} />Forecast</span>
              <span className="lg"><span className="sw" style={{ background: '#0A0A0A' }} />Selected month</span>
            </div>
            <div style={{ overflowX: 'auto', marginTop: 10 }}>
              <div style={{ display: 'flex', gap: 12, minWidth: 760 }}>
                <div style={{ position: 'relative', width: 52, flex: 'none', height: 300 }}>
                  <span className="yl" style={{ bottom: 0 }}>0</span>
                  <span className="yl" style={{ bottom: 60 }}>5</span>
                  <span className="yl" style={{ bottom: 120 }}>10</span>
                  <span className="yl" style={{ bottom: 180 }}>15</span>
                  <span className="yl" style={{ bottom: 240 }}>20</span>
                  <span className="yl" style={{ bottom: 280, color: '#8A8A8A' }}>MWh</span>
                </div>
                <div style={{ position: 'relative', flex: 1, minWidth: 0 }}>
                  <div style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 300, pointerEvents: 'none' }}>
                    <span className="gl" style={{ bottom: 0 }} /><span className="gl" style={{ bottom: 60 }} /><span className="gl" style={{ bottom: 120 }} /><span className="gl" style={{ bottom: 180 }} /><span className="gl" style={{ bottom: 240 }} />
                  </div>
                  <div style={{ position: 'relative', display: 'flex' }}>
                    {mcols.map((m, i) => (
                      <button key={m.lab} className={m.cls} onClick={() => setMonth(i)} aria-pressed={m.sel} aria-label={m.aria}>
                        <span className="plot" style={{ display: 'block', height: 300 }}>
                          <span className="mstack" style={{ width: 44, marginLeft: -22 }}>{m.blocks.map((b, k) => (<span key={k} className={b.cls} style={{ height: b.h + 'px' }} />))}</span>
                          {m.sel && <span className={m.tipCls} style={{ bottom: m.tipB }}>{m.tip}<small>{m.tipSub}</small></span>}
                        </span>
                        <span className="xl">{m.lab}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </>
        )}

        <div className="fs" style={{ gridTemplateColumns: 'repeat(6, minmax(0, 1fr))', marginTop: 20 }}>
          {facts.map((f) => (<div key={f.l} className="fc"><div className="fl">{f.l}</div><div className="fv">{f.v}</div></div>))}
        </div>
        <p className="why"><b>Why:</b> {why}</p>
      </section>

      <div className="hrow">
        <section className="card" aria-label="By inverter" style={{ flex: '1.55 1 620px' }}>
          <div className="ct">By inverter</div>
          <div className="cs">Four 30 kW inverters, three strings each. Performance ratio is for December.</div>
          <div style={{ overflowX: 'auto', marginTop: 12 }}>
            <table className="t" style={{ minWidth: 640 }}>
              <thead>
                <tr>
                  <th scope="col" style={{ width: '27%' }}>Inverter</th>
                  <th scope="col" style={{ width: '14%' }}>Output now</th>
                  <th scope="col" style={{ width: '14%' }}>Today</th>
                  <th scope="col" style={{ width: '15%' }}>December</th>
                  <th scope="col" style={{ width: '9%' }}>PR</th>
                  <th scope="col" style={{ width: '21%' }}>Status</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <th scope="row"><div style={INVERTER_TH}>INV-A</div><div className="sub2">S-01 – S-03 · South</div></th>
                  <td>22.5 kW</td>
                  <td>94.5 kWh</td>
                  <td>1,729 kWh</td>
                  <td>83%</td>
                  <td><span className="chip cn"><span className="ldot" />Normal</span></td>
                </tr>
                <tr>
                  <th scope="row"><div style={INVERTER_TH}>INV-B</div><div className="sub2">S-04 – S-06 · South, West</div></th>
                  <td>22.4 kW</td>
                  <td>94.4 kWh</td>
                  <td>1,727 kWh</td>
                  <td>83%</td>
                  <td><span className="chip cn"><span className="ldot" />Normal</span></td>
                </tr>
                <tr>
                  <th scope="row"><div style={INVERTER_TH}>INV-C</div><div className="sub2">S-07 – S-09 · Annex, East</div></th>
                  <td>19.0 kW</td>
                  <td>79.7 kWh</td>
                  <td>1,465 kWh</td>
                  <td style={{ color: '#C62533' }}>71%</td>
                  <td><Link className="chip cp" to="/strings">2 strings soiled</Link></td>
                </tr>
                <tr>
                  <th scope="row"><div style={INVERTER_TH}>INV-D</div><div className="sub2">S-10 – S-12 · West</div></th>
                  <td>22.5 kW</td>
                  <td>95.4 kWh</td>
                  <td>1,735 kWh</td>
                  <td>83%</td>
                  <td><span className="chip cn"><span className="ldot" />Normal</span></td>
                </tr>
              </tbody>
              <tfoot>
                <tr>
                  <th scope="row" style={{ textAlign: 'left', fontWeight: 500, color: '#0A0A0A', height: 56, padding: 0 }}>All 12 strings</th>
                  <td style={FOOT_TD}>86.4 kW</td>
                  <td style={FOOT_TD}>364.0 kWh</td>
                  <td style={FOOT_TD}>6,656 kWh</td>
                  <td style={FOOT_TD}>80%</td>
                  <td style={{ height: 56 }}><br /></td>
                </tr>
              </tfoot>
            </table>
          </div>
        </section>

        <section className="card" aria-label="Output lost in December" style={{ flex: '1 1 400px', display: 'flex', flexDirection: 'column' }}>
          <div className="ct">Output lost in December</div>
          <div className="cs">Against what the panels could make in clear, cool conditions</div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginTop: 18, flexWrap: 'wrap' }}>
            <span className="big">2,060<span className="unit">kWh</span></span>
            <span className="mini">about $430 at $0.21/kWh</span>
          </div>
          <div style={{ marginTop: 14 }}>
            <div className="lrow2"><span>Weather</span><span className="track"><span style={{ width: '100%', background: '#BDBDBD' }} /></span><span className="v">1,140 kWh</span></div>
            <div className="lrow2"><span>Heat</span><span className="track"><span style={{ width: '37%', background: '#BDBDBD' }} /></span><span className="v">420 kWh</span></div>
            <div className="lrow2"><span style={{ color: '#C62533' }}>Soiling, 2 strings</span><span className="track"><span style={{ width: '27%', background: '#E5484D' }} /></span><span className="v" style={{ color: '#C62533' }}>310 kWh</span></div>
            <div className="lrow2"><span>Inverters, cabling</span><span className="track"><span style={{ width: '17%', background: '#BDBDBD' }} /></span><span className="v">190 kWh</span></div>
            <div className="lrow2"><span>Curtailment</span><span className="track"><span style={{ width: '0%', background: '#BDBDBD' }} /></span><span className="v">0 kWh</span></div>
          </div>
          <p className="why" style={{ marginTop: 'auto', paddingTop: 16 }}><b>Why:</b> soiling is the only loss here you can act on. Cleaning S-07 and S-08 should win back about 26 kWh a day.</p>
          <div style={{ paddingTop: 14 }}><Link className="btn2" to="/strings"><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 3.5c3 3.6 5.5 6.6 5.5 9.6a5.5 5.5 0 0 1-11 0c0-3 2.5-6 5.5-9.6z" /></svg>Book cleaning on Strings</Link></div>
        </section>
      </div>
    </Shell>
  )
}
