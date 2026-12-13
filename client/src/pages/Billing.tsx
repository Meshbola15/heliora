import { useState } from 'react'
import type { CSSProperties } from 'react'
import { ArrowDown, ArrowUp, Download, FileSpreadsheet, Loader2, Mail, SearchX } from 'lucide-react'
import './Billing.css'
import Seg from '../ui/Seg'
import Menu from '../ui/Menu'
import type { MenuEntry } from '../ui/Menu'
import CountUp from '../ui/CountUp'
import { CardSkeleton, Empty, Sk } from '../ui/Layout'
import { usePageReady, usePending } from '../ui/hooks'
import { useApp } from '../state/context'

type Month = [string, string, number, number]
type Stmt = [string, string, number, number, number, number, string]

const MONTHS: Month[] = [
  ['Jan', 'January', 16.7, 1.7], ['Feb', 'February', 16.2, 1.4], ['Mar', 'March', 17.2, 1.7], ['Apr', 'April', 16.0, 1.2],
  ['May', 'May', 14.8, 0.8], ['Jun', 'June', 12.6, 0.5], ['Jul', 'July', 11.8, 0.4], ['Aug', 'August', 12.1, 0.5],
  ['Sep', 'September', 12.7, 0.7], ['Oct', 'October', 14.7, 1.1], ['Nov', 'November', 15.7, 1.4], ['Dec', 'December', 6.5, 0.2],
]
const DEC_FORECAST = 3890
const PX = 0.05
const STMTS: Stmt[] = [
  ['December 2026', '1–12 Dec so far', 2950, 620, 200, 14, 'open'],
  ['November 2026', '1–30 Nov', 9200, 1932, 1400, 98, 'Paid 5 Dec'],
  ['October 2026', '1–31 Oct', 10700, 2247, 1100, 77, 'Paid 5 Nov'],
  ['September 2026', '1–30 Sep', 12100, 2541, 700, 49, 'Paid 5 Oct'],
  ['August 2026', '1–31 Aug', 13400, 2814, 500, 35, 'Paid 5 Sep'],
  ['July 2026', '1–31 Jul', 13700, 2877, 400, 28, 'Paid 5 Aug'],
  ['June 2026', '1–30 Jun', 11400, 2394, 500, 35, 'Paid 5 Jul'],
]
function money(n: number) { return '$' + Math.round(n).toLocaleString('en-US') }
function num(n: number) { return n.toLocaleString('en-US') }

const statRow: CSSProperties = { display: 'flex', alignItems: 'center', gap: 10, marginTop: 12, flexWrap: 'wrap' }
const statNote: CSSProperties = { fontSize: 14.5, color: 'var(--n-6b)' }
const statBody: CSSProperties = { marginTop: 'auto', paddingTop: 18 }

function Trend({ sw, d }: { sw: string; d: string }) {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
  )
}
const UP = 'M5 16l5.5-6 3.5 3.5L19 8M19 8h-4.5M19 8v4.5'
const CHECK = 'M5 12.5l4.5 4.5L19 7.5'

type Filter = 'all' | 'open' | 'paid'
type SortKey = 'ym' | 'imp' | 'chg' | 'exp' | 'cr' | 'net'
const FILTERS: { value: Filter; label: string }[] = [{ value: 'all', label: 'All' }, { value: 'open', label: 'Open' }, { value: 'paid', label: 'Paid' }]
const COLS: { key: SortKey; label: string; w: string }[] = [
  { key: 'ym', label: 'Period', w: '14%' }, { key: 'imp', label: 'Imported', w: '12%' }, { key: 'chg', label: 'Charges', w: '10%' },
  { key: 'exp', label: 'Exported', w: '11%' }, { key: 'cr', label: 'Credit', w: '9%' }, { key: 'net', label: 'Net', w: '10%' },
]
const file = (ym: number, ext: string) => `Northvale-WGD-2026-${String(ym).padStart(2, '0')}.${ext}`

export default function Billing() {
  const ready = usePageReady('billing')
  const { toast } = useApp()
  const [month, setMonth] = useState(11)
  const [hover, setHover] = useState<number | null>(null)
  const [picked, setPicked] = useState(false)
  const [filter, setFilter] = useState<Filter>('all')
  const [q, setQ] = useState('')
  const [sort, setSort] = useState<{ key: SortKey; dir: 1 | -1 }>({ key: 'ym', dir: -1 })
  const [dl, setDl] = useState<Record<number, boolean>>({})
  const [busy, setBusy] = useState<string | null>(null)
  const [pending, run] = usePending()

  const shown = hover ?? month
  const mcols = MONTHS.map((m, i) => {
    const sel = month === i
    const isDec = i === 11
    const avoided = Math.round(m[2] * 210)
    const credit = Math.round(m[3] * 70)
    const total = avoided + credit
    const blocks: { cls: string; h: number }[] = [{ cls: 'mb ' + (sel ? 'mk' : 'mg'), h: Math.round(avoided * PX) }]
    if (credit >= 30) blocks.push({ cls: 'mb mg2', h: Math.max(10, Math.round(credit * PX) - 4) })
    if (isDec) blocks.push({ cls: 'mb ' + (sel ? 'mhk' : 'mh'), h: Math.round((DEC_FORECAST - total) * PX) - 4 })
    let top = 0
    blocks.forEach((bk, k) => { top += bk.h + (k ? 4 : 0) })
    return {
      cls: sel ? 'col on' : 'col', sel, lab: m[0], blocks,
      tipB: top + 10, tipCls: i >= 10 ? 'tip tr' : 'tip', tip: money(total),
      tipSub: isDec ? 'saved so far' : money(avoided) + ' + ' + money(credit) + ' credit',
      aria: m[1] + ', ' + money(total) + ' saved' + (isDec ? ' so far' : ''),
      pick: () => { setMonth(i); setPicked(true) },
    }
  })
  const m = MONTHS[month]
  const avoided = Math.round(m[2] * 210)
  const credit = Math.round(m[3] * 70)
  const facts = [
    { l: month === 11 ? 'Month · so far' : 'Month', v: month === 11 ? 'Dec · 12 days' : m[1] },
    { l: 'Grid power avoided', v: money(avoided) + ' · ' + m[2] + ' MWh' },
    { l: 'Export credit', v: money(credit) + ' · ' + m[3] + ' MWh' },
    { l: 'Total saved', v: money(avoided + credit) },
  ]

  const all = STMTS.map((r, i) => ({ r, i, ym: 12 - i, open: r[6] === 'open', net: r[3] - r[5] }))
  const needle = q.trim().toLowerCase()
  const rows = all
    .filter((x) => (filter === 'all' || (filter === 'open') === x.open) && (!needle || (x.r[0] + ' ' + x.r[1]).toLowerCase().includes(needle)))
    .sort((a, b) => {
      const va = sort.key === 'ym' ? a.ym : sort.key === 'imp' ? a.r[2] : sort.key === 'chg' ? a.r[3] : sort.key === 'exp' ? a.r[4] : sort.key === 'cr' ? a.r[5] : a.net
      const vb = sort.key === 'ym' ? b.ym : sort.key === 'imp' ? b.r[2] : sort.key === 'chg' ? b.r[3] : sort.key === 'exp' ? b.r[4] : sort.key === 'cr' ? b.r[5] : b.net
      return (va - vb) * sort.dir
    })
  const sortBy = (key: SortKey) => setSort((s) => (s.key === key ? { key, dir: s.dir === 1 ? -1 : 1 } : { key, dir: -1 }))
  const clear = () => { setQ(''); setFilter('all') }

  const pdf = async (x: (typeof all)[number]) => {
    const name = file(x.ym, 'pdf')
    setBusy(name)
    try {
      await run({ ms: x.open ? 700 : 1100, fail: x.open })
      setDl((p) => ({ ...p, [x.i]: true }))
      toast({ title: 'Statement downloaded', sub: name, tone: 'success' })
    } catch {
      toast({ title: 'December statement is not final yet', sub: 'It closes on 31 Dec, so a final PDF cannot be produced. Download the CSV for usage so far.', tone: 'error' })
    } finally { setBusy(null) }
  }
  const csv = (x: (typeof all)[number]) => {
    const name = file(x.ym, 'csv')
    toast({ title: 'CSV exported', sub: name + (x.open ? ' · usage to 12 Dec 13:40' : ''), tone: 'success' })
  }
  const email = async (x: (typeof all)[number]) => {
    const name = file(x.ym, 'pdf')
    setBusy('mail-' + name)
    await run({ ms: 1000 })
    setBusy(null)
    toast({ title: 'Statement emailed to Lena Vogt', sub: (x.open ? 'Usage summary to 12 Dec' : name) + ' · sent 13:41', tone: 'success' })
  }
  const menu = (x: (typeof all)[number]): MenuEntry[] => [
    { label: 'Download PDF', icon: <Download size={16} />, onSelect: () => { void pdf(x) } },
    { label: 'Download CSV', icon: <FileSpreadsheet size={16} />, onSelect: () => csv(x) },
    'sep',
    { label: 'Email to Lena Vogt', icon: <Mail size={16} />, onSelect: () => { void email(x) } },
  ]

  return (
    <>
      <div className="ph">
        <div><div className="d">Saturday, 12 December 2026</div><h1>Billing</h1></div>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 10, height: 46, padding: '0 20px 0 16px', borderRadius: 23, background: 'var(--n-ff)', fontSize: 15.5, whiteSpace: 'nowrap' }}><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 3.5h12v17l-2.5-1.6-2 1.6-1.5-1.2-1.5 1.2-2-1.6L6 20.5z" /><path d="M9 8.5h6M9 12h6" /></svg>Import $0.21/kWh · Export $0.07/kWh</span>
      </div>

      <div className="hrow">
        <section className="card stat" aria-label="Saved in December">
          <span className="ct">Saved in December</span>
          <span className="cs">1–12 Dec, solar used plus export credit</span>
          <div style={statBody}>{!ready ? <><Sk h={40} w="62%" /><Sk h={14} w="80%" style={{ marginTop: 14 }} /></> : <>
            <span className="big"><CountUp value={1379} prefix="$" /></span>
            <div style={statRow}><span className="dup"><Trend sw="2.2" d={UP} /></span><span style={statNote}>On track for about $3,890</span></div>
</>}
          </div>
        </section>
        <section className="card stat" aria-label="Saved in 2026">
          <span className="ct">Saved in 2026</span>
          <span className="cs">January to today</span>
          <div style={statBody}>{!ready ? <><Sk h={40} w="62%" /><Sk h={14} w="80%" style={{ marginTop: 14 }} /></> : <>
            <span className="big"><CountUp value={35882} prefix="$" /></span>
            <div style={statRow}><span className="dup"><Trend sw="2.2" d={UP} /></span><span className="pct">+3%</span><span style={statNote}>vs same point in 2025</span></div>
</>}
          </div>
        </section>
        <section className="card stat" aria-label="Grid bill so far">
          <span className="ct">Grid bill so far</span>
          <span className="cs">December statement, still open</span>
          <div style={statBody}>{!ready ? <><Sk h={40} w="62%" /><Sk h={14} w="80%" style={{ marginTop: 14 }} /></> : <>
            <span className="big"><CountUp value={606} prefix="$" /></span>
            <div style={statRow}><span className="mini">Open</span><span style={statNote}>2,950 kWh, less $14 credit</span></div>
</>}
          </div>
        </section>
        <section className="card stat" aria-label="Lifetime savings">
          <span className="ct">Lifetime savings</span>
          <span className="cs">Since March 2022</span>
          <div style={statBody}>{!ready ? <><Sk h={40} w="62%" /><Sk h={14} w="80%" style={{ marginTop: 14 }} /></> : <>
            <span className="big"><CountUp value={180882} prefix="$" /></span>
            <div style={statRow}><span className="dup"><Trend sw="2.4" d={CHECK} /></span><span style={statNote}>Paid back in August 2026</span></div>
</>}
          </div>
        </section>
      </div>

      <div className="hrow">
        <section className="card" aria-label="Savings by month" style={{ flex: '1.6 1 620px', display: 'flex', flexDirection: 'column' }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 }}>
            <div>
              <div className="ct">Savings by month</div>
              <div className="cs">2026. Pick a month for its split. Hatched: forecast for the rest of December.</div>
            </div>
            <span className="mini">2026</span>
          </div>
          {!ready ? <CardSkeleton chart={272} rows={1} /> : <>
          <div style={{ overflowX: 'auto', marginTop: 16 }}>
            <div style={{ display: 'flex', gap: 12, minWidth: 600 }}>
              <div style={{ position: 'relative', width: 52, flex: 'none', height: 272 }}>
                <span className="yl" style={{ bottom: 0 }}>$0</span>
                <span className="yl" style={{ bottom: 50 }}>$1k</span>
                <span className="yl" style={{ bottom: 100 }}>$2k</span>
                <span className="yl" style={{ bottom: 150 }}>$3k</span>
                <span className="yl" style={{ bottom: 200 }}>$4k</span>
              </div>
              <div style={{ position: 'relative', flex: 1, minWidth: 0 }}>
                <div style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 272, pointerEvents: 'none' }}>
                  <span className="gl" style={{ bottom: 0 }}></span><span className="gl" style={{ bottom: 50 }}></span><span className="gl" style={{ bottom: 100 }}></span><span className="gl" style={{ bottom: 150 }}></span><span className="gl" style={{ bottom: 200 }}></span>
                </div>
                <div style={{ position: 'relative', display: 'flex' }}>
                  {mcols.map((c, ci) => (
                    <button key={c.lab} className={c.cls} onClick={c.pick} aria-pressed={c.sel} aria-label={c.aria}
                      onMouseEnter={() => setHover(ci)} onMouseLeave={() => setHover(null)} onFocus={() => setHover(ci)} onBlur={() => setHover(null)}>
                      <span className="plot" style={{ display: 'block', height: 272 }}>
                        <span className="mstack">{c.blocks.map((b, k) => <span key={k} className={b.cls + ' hx-grow-y'} style={{ height: b.h, '--k': ci + k } as CSSProperties}></span>)}</span>
                        {ci === shown && <span className={c.tipCls} style={{ bottom: c.tipB }}>{c.tip}<small>{c.tipSub}</small></span>}
                      </span>
                      <span className="xl">{c.lab}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px 18px', marginTop: 14, paddingLeft: 64 }}>
            <span className="lg"><span className="sw" style={{ background: 'var(--n-e6)' }}></span>Grid power avoided</span>
            <span className="lg"><span className="sw" style={{ background: 'var(--n-f0)', boxShadow: 'inset 0 0 0 1px var(--n-e2)' }}></span>Export credit</span>
            <span className="lg"><span className="sw mh" style={{ boxShadow: 'inset 0 0 0 1px var(--n-e2)' }}></span>Forecast</span>
            <span className="lg"><span className="sw" style={{ background: 'var(--n-0a)' }}></span>Selected month</span>
          </div>
          <div className="fs" style={{ gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', marginTop: 18 }}>
            {facts.map((f) => <div className="fc" key={f.l}><div className="fl">{f.l}</div><div key={month} className={picked ? 'fv hx-flash' : 'fv'}>{f.v}</div></div>)}
          </div>
          </>}
        </section>

        <section className="card" aria-label="Payback" style={{ flex: '1 1 380px', display: 'flex', flexDirection: 'column' }}>
          <div className="ct">Payback</div>
          <div className="cs">Lifetime savings against what the system cost</div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginTop: 18, flexWrap: 'wrap' }}>
            <span className="big"><CountUp value={108} /><span className="unit">%</span></span>
            <span style={{ fontSize: 14.5, color: 'var(--n-4d)', lineHeight: 1.4 }}>of the system cost<br />recovered</span>
          </div>
          <div style={{ marginTop: 22 }}>
            <div className="sbar" role="img" aria-label="$168,000 cost recovered, plus $12,882 ahead">
              <span className="sseg hx-grow-x" style={{ flex: '168 1 0', background: 'var(--n-0a)', '--k': 0 } as CSSProperties}></span>
              <span className="sseg hx-grow-x" style={{ flex: '12.9 1 0', background: '#1FE88A', '--k': 9 } as CSSProperties}></span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13.5, color: 'var(--n-6b)', marginTop: 8 }}><span>Mar 2022</span><span>Paid back Aug 2026</span></div>
          </div>
          <div className="flist" style={{ marginTop: 14 }}>
            <div className="frow"><span>System cost</span><span>$168,000</span></div>
            <div className="frow"><span>Saved so far</span><span>$180,882</span></div>
            <div className="frow"><span>Ahead by</span><span style={{ color: 'var(--green-ink)' }}>$12,882</span></div>
            <div className="frow"><span>Next 12 months</span><span>about $38,900</span></div>
          </div>
          <p className="why" style={{ marginTop: 'auto', paddingTop: 14 }}><b>Why:</b> paid back in 4 years 5 months. Cleaning S-07 and S-08 adds about $5.50 a day.</p>
        </section>
      </div>

      <section className="card" aria-label="Statements">
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-start', justifyContent: 'space-between', gap: '12px 24px' }}>
          <div>
            <div className="ct">Statements</div>
            <div className="cs">Grid imports and export credits from your utility, by month</div>
          </div>
        </div>
        {!ready ? <CardSkeleton rows={5} /> : <>
        <div className="bl-bar">
          <Seg label="Statement status" value={filter} onChange={setFilter} options={FILTERS} />
          <div style={{ flex: 1 }} />
          <label className="srch" style={{ width: 320, maxWidth: '100%' }}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" style={{ stroke: 'var(--n-5c)' }} strokeWidth="1.6" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5" /><path d="M20 20l-4.2-4.2" /></svg>
            <input type="search" placeholder="Find a period, e.g. Oct" aria-label="Find a statement period" value={q} onChange={(e) => setQ(e.target.value)} />
          </label>
        </div>
        {rows.length === 0 ? (
          <Empty icon={<SearchX size={22} />} title="No statements match" body="Nothing for that period and status. Statements run from June 2026." action={<button type="button" className="btn2" onClick={clear}>Clear filters</button>} />
        ) : (
        <div style={{ overflowX: 'auto', marginTop: 12 }}>
          <table className="t" style={{ minWidth: 960 }}>
            <thead>
              <tr>
                {COLS.map((c) => (
                  <th key={c.key} scope="col" style={{ width: c.w }} aria-sort={sort.key === c.key ? (sort.dir === 1 ? 'ascending' : 'descending') : 'none'}>
                    <button type="button" className="bl-sort" onClick={() => sortBy(c.key)}>{c.label}{sort.key === c.key && (sort.dir === 1 ? <ArrowUp size={14} /> : <ArrowDown size={14} />)}</button>
                  </th>
                ))}
                <th scope="col" style={{ width: '17%' }}>Status</th>
                <th scope="col" style={{ width: '17%' }}><span style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)' }}>Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {rows.map((x) => {
                const r = x.r
                const name = file(x.ym, 'pdf')
                const working = pending && busy === name
                return (
                  <tr key={r[0]}>
                    <th scope="row"><div style={{ fontWeight: 500, color: 'var(--n-0a)', fontSize: 15 }}>{r[0]}</div><div className="sub2">{r[1]}</div></th>
                    <td>{num(r[2])} kWh</td>
                    <td>{money(r[3])}</td>
                    <td>{num(r[4])} kWh</td>
                    <td style={{ color: 'var(--green-ink)' }}>−{money(r[5])}</td>
                    <td style={{ fontWeight: 500 }}>{money(x.net)}</td>
                    <td><span className={x.open ? 'chip cgy' : 'chip cg'}>{x.open ? 'Open · closes 31 Dec' : r[6]}</span></td>
                    <td style={{ textAlign: 'right', paddingRight: 0 }}>
                      <span className="bl-act">
                        {!x.open && <button className="pg" onClick={() => { void pdf(x) }} disabled={pending} aria-label={`Download ${r[0]} statement as PDF`}>{working ? <><Loader2 size={14} className="hx-spin" />Preparing…</> : dl[x.i] ? 'Downloaded' : 'Download PDF'}</button>}
                        <Menu items={menu(x)} label={`Actions for ${r[0]} statement`} />
                      </span>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        )}
        </>}
      </section>
    </>
  )
}
