import { useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowDown, ArrowUp, ChevronsUpDown, Copy, Droplets, Layers, Loader2, Search, X } from 'lucide-react'
import './Strings.css'
import Seg from '../ui/Seg'
import Menu from '../ui/Menu'
import Popover from '../ui/Popover'
import CountUp from '../ui/CountUp'
import { CardSkeleton, Empty, Sk } from '../ui/Layout'
import { usePageReady, usePending, failOnce } from '../ui/hooks'
import { useApp, CLEANING_DAY } from '../state/context'
import { CONTRACTOR } from '../data/org'
import { useMe } from '../state/auth'
import { useLive } from '../state/live'
import { clock, inThisLight, withLive } from '../data/telemetry'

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
type SortKey = 'id' | 'now' | 'vs' | 'today' | 'temp' | 'days' | 'status'
type IssueRec = { id: number; str: string; type: string; time: string; by: string }

const ISSUE_TYPES = ['Shading or obstruction', 'Wiring or connector fault', 'Soiling or debris', 'Cracked or damaged panel', 'Inverter alarm on this string', 'Other']
const RED = 'var(--red-ink)'
let issueSeq = 0

function Th({ k, label, w, sort, dir, onSort }: { k: SortKey; label: string; w: string; sort: SortKey | null; dir: 1 | -1; onSort: (k: SortKey) => void }) {
  const on = sort === k
  return (
    <th scope="col" style={{ width: w }} aria-sort={on ? (dir === 1 ? 'ascending' : 'descending') : 'none'}>
      <button className="rowbtn sg-th" onClick={() => onSort(k)}>
        {label}
        {on ? (dir === 1 ? <ArrowUp size={14} /> : <ArrowDown size={14} />) : <ChevronsUpDown size={14} className="sg-th-idle" />}
      </button>
    </th>
  )
}

export default function Strings() {
  const ME = useMe()
  const ready = usePageReady('strings')
  const { booked, book, unbook, toast } = useApp()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const qs = params.get('s')
  const sel = qs && STRINGS.some((x) => x.id === qs) ? qs : 'S-07'
  const [log, setLog] = useState<IssueRec[]>([])
  const [tab, setTab] = useState<Tab>('all')
  const [q, setQ] = useState('')
  const [sort, setSort] = useState<SortKey | null>(null)
  const [dir, setDir] = useState<1 | -1>(1)
  const [busy, setBusy] = useState<string | null>(null)
  const [bookPending, runBook] = usePending()
  const L = useLive()
  const LIVE = withLive(STRINGS, L)
  const expNow = inThisLight(L, EXPECTED)
  const byLive = (id: string) => LIVE.find((x) => x.id === id) ?? byId(id)
  const [hov, setHov] = useState<number | null>(null)
  const detailRef = useRef<HTMLElement>(null)

  const select = (id: string, scroll = false) => {
    setParams({ s: id }, { replace: true })
    if (scroll) detailRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const doBook = (id: string) => {
    if (bookPending) return
    setBusy(id)
    const fail = failOnce('clearfield-schedule')
    runBook({ ms: 1100, fail }).then(
      () => {
        book([id])
        toast({ title: `Cleaning booked for ${id}`, sub: `${CLEANING_DAY} · ${CONTRACTOR.company}, ${CONTRACTOR.tech} · booked by ${ME.name}`, tone: 'success', action: { label: 'Undo', run: () => unbook([id]) } })
      },
      () => {
        toast({ title: 'Booking didn’t go through', sub: `${CONTRACTOR.company}’s scheduling system didn’t respond.`, tone: 'error', action: { label: 'Try again', run: () => doBook(id) } })
      },
    ).finally(() => setBusy(null))
  }
  const doCancel = (id: string) => {
    unbook([id])
    toast({ title: `Cleaning cancelled for ${id}`, sub: `${CLEANING_DAY} visit released`, tone: 'success', action: { label: 'Undo', run: () => book([id]) } })
  }
  const logIssue = (str: string, type: string) => {
    const rec: IssueRec = { id: ++issueSeq, str, type, time: '13:' + String(41 + (issueSeq % 18)).padStart(2, '0'), by: ME.name }
    setLog((p) => [rec, ...p])
    toast({ title: `Issue logged for ${str}`, sub: `${type} · ${rec.time} · ${rec.by}`, tone: 'success', action: { label: 'Undo', run: () => setLog((p) => p.filter((x) => x.id !== rec.id)) } })
  }
  const copyId = (id: string) => {
    navigator.clipboard?.writeText(id).catch(() => undefined)
    toast({ title: `Copied ${id}`, tone: 'success' })
  }
  const onSort = (k: SortKey) => {
    if (sort === k) {
      if (dir === 1) setDir(-1)
      else setSort(null)
    } else { setSort(k); setDir(1) }
  }

  const roofs = ROOFS.map(([name, ids], ri) => {
    let kw = 0
    const tiles = ids.map((id, ti) => {
      const s = byLive(id)
      const isSel = sel === id
      const pct = Math.round((s.now / expNow - 1) * 100)
      kw += s.now
      return {
        id,
        inv: s.inv,
        now: s.now.toFixed(1),
        sel: isSel,
        k: ri * 3 + ti,
        cls: 'tile hx-pop-in' + (s.bad ? ' bad' : '') + (isSel ? ' on' : ''),
        delta: s.bad ? (booked[id] ? 'Cleaning Mon' : signed(pct) + '% · soiling') : signed(pct) + '%',
        aria: id + ', ' + s.now + ' kilowatts, ' + pct + ' percent versus expected',
      }
    })
    return { name, n: ids.length, basis: ids.length * 128, maxw: ids.length * 150 + (ids.length - 1) * 10, tiles, kw: kw.toFixed(1) }
  })

  const s = byLive(sel)
  const pct = Math.round((s.now / expNow - 1) * 100)
  const share = s.today / 364
  const maxV = 60
  const week = WEEK.map((w, i) => {
    const v = w[1] * share
    const H = Math.round((v / maxV) * 150)
    const last = i === WEEK.length - 1
    return { lab: w[0], v: v.toFixed(1), site: w[1], h: H, lb: H + 8, cls: last ? 'col nohover on' : 'col nohover', bcls: last ? 'qs k' : 'qs g' }
  })
  const isB = !!booked[s.id]
  const myLog = log.filter((x) => x.str === s.id)
  const rowBusy = bookPending && busy === s.id
  const d = {
    ok: !s.bad,
    status: s.bad ? (isB ? 'Cleaning Mon 14 Dec' : 'Soiling likely') : 'Normal',
    stCls: s.bad ? (isB ? 'chip cg' : 'chip cp') : 'chip cn',
    canBook: !!s.bad && !isB,
    isBooked: !!s.bad && isB,
    vsColor: s.bad ? RED : 'var(--n-0a)',
    cleanColor: s.days > 60 ? RED : 'var(--n-0a)',
    pattern: s.bad ? 'About 20% behind, every hour' : 'Within 3% of the other strings',
    cause: s.bad ? 'Dirt on the panels' : 'None found',
    gainLabel: s.bad ? 'Gain from cleaning' : 'Next cleaning due',
    gain: s.bad ? 'About 13 kWh a day' : 'In ' + (90 - s.days) + ' days',
    why: s.bad
      ? 'The gap holds at every hour and in every kind of weather, so it isn’t shade or a wiring fault. Both Annex strings drifted together since their last cleaning 94 days ago.'
      : 'Tracking the rest of the array all day. Strings on the South and West roofs are cleaned every 90 days.',
  }

  const query = q.trim().toLowerCase()
  const badCount = STRINGS.filter((x) => x.bad).length
  const list = LIVE.filter((x) => {
    if (tab === 'att' && !x.bad) return false
    if (tab === 'ok' && x.bad) return false
    if (!query) return true
    return (x.id + ' ' + x.inv + ' ' + x.roof).toLowerCase().indexOf(query) >= 0
  })
  const vsOf = (x: StringItem) => Math.round((x.now / expNow - 1) * 100)
  const stRank = (x: StringItem) => (x.bad ? (booked[x.id] ? 1 : 2) : 0)
  const sorted = sort
    ? [...list].sort((a, b) => {
        const va = sort === 'id' ? a.id : sort === 'now' ? a.now : sort === 'vs' ? vsOf(a) : sort === 'today' ? a.today : sort === 'temp' ? a.temp : sort === 'days' ? a.days : stRank(a)
        const vb = sort === 'id' ? b.id : sort === 'now' ? b.now : sort === 'vs' ? vsOf(b) : sort === 'today' ? b.today : sort === 'temp' ? b.temp : sort === 'days' ? b.days : stRank(b)
        return (va < vb ? -1 : va > vb ? 1 : 0) * dir
      })
    : list
  const rows = sorted.map((x) => {
    const b = !!booked[x.id]
    let status = 'Normal'
    let stCls = 'chip cn'
    if (x.bad) {
      status = b ? 'Cleaning Mon 14 Dec' : 'Soiling likely'
      stCls = b ? 'chip cg' : 'chip cp'
    }
    return {
      id: x.id, where: x.roof + ' · ' + x.inv, now: x.now.toFixed(1), today: x.today.toFixed(1), temp: x.temp,
      w: ((x.now / 10) * 100).toFixed(0) + '%', barColor: x.bad ? '#E5484D' : 'var(--n-bd)', vs: signed(vsOf(x)) + '%',
      bad: !!x.bad, ok: !x.bad, cleaned: x.days + ' days ago', cleanColor: x.days > 60 ? RED : 'var(--n-0a)',
      status, stCls, canBook: !!x.bad && !b, isBooked: !!x.bad && b,
    }
  })
  const tabs: { value: Tab; label: string }[] = [
    { value: 'all', label: 'All · 12' },
    { value: 'att', label: 'Needs attention · ' + badCount },
    { value: 'ok', label: 'Normal · ' + (STRINGS.length - badCount) },
  ]
  const clearFilters = () => { setQ(''); setTab('all') }

  return (
    <>
      <div className="ph">
        <div>
          <div className="d">Saturday, 12 December 2026</div>
          <h1>Strings</h1>
        </div>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 10, height: 46, padding: '0 20px 0 16px', borderRadius: 23, background: 'var(--n-ff)', fontSize: 15.5, whiteSpace: 'nowrap' }}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 5h14l-2 10H4z" /><path d="M5 10h14M11.5 5l-1.5 10" /></svg>
          12 strings · 300 panels · 4 inverters
        </span>
      </div>

      <section className="card" aria-label="Roof layout">
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-start', justifyContent: 'space-between', gap: '12px 24px' }}>
          <div>
            <div className="ct">Roof layout</div>
            <div className="cs">Each tile is one string of 25 panels, showing output now (updated {clock(L.t, true)}). Pick one for its detail.</div>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px 18px', paddingTop: 4 }}>
            <span className="lg"><span className="sw" style={{ background: 'var(--n-f6)', boxShadow: 'inset 0 0 0 1px var(--n-e6)' }} />Normal</span>
            <span className="lg"><span className="sw" style={{ background: 'var(--red-wash-2)', boxShadow: 'inset 0 0 0 1px var(--red-line)' }} />Below expected</span>
            <span className="lg"><span className="sw" style={{ background: 'var(--n-0a)' }} />Selected</span>
          </div>
        </div>
        {!ready ? (
          <CardSkeleton rows={3} chart={112} />
        ) : (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '20px 24px', marginTop: 20 }}>
            {roofs.map((rf) => (
              <div key={rf.name} className="roof" style={{ flex: `${rf.n} 1 ${rf.basis}px`, maxWidth: rf.maxw }}>
                <div className="rl2"><span>{rf.name}</span><span className="tnum">{rf.kw} kW</span></div>
                <div className="tiles" style={{ gridTemplateColumns: `repeat(${rf.n}, minmax(0, 1fr))` }}>
                  {rf.tiles.map((t) => (
                    <button key={t.id} className={t.cls} style={{ '--k': t.k } as React.CSSProperties} onClick={() => select(t.id)} aria-pressed={t.sel} aria-label={t.aria}>
                      <span className="tid sg-tid">{t.id}<span className="sg-inv">{t.inv}</span></span>
                      <span><span className="tv" style={{ display: 'block' }}>{t.now}<small>kW</small></span><span className="td">{t.delta}</span></span>
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="card" aria-label="String detail" ref={detailRef} style={{ scrollMarginTop: 16 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '14px 24px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
            <span className="big hx-flash" key={s.id} style={{ fontSize: 36 }}>{s.id}</span>
            <div>
              <div style={{ fontSize: 15.5 }}>{s.roof} · {s.inv}</div>
              <div className="cs" style={{ marginTop: 2 }}>25 panels × 400 W · 10 kWp</div>
            </div>
            <span className={d.stCls}>{d.ok && <span className="ldot" />}{d.status}</span>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
            {d.canBook && (
              <button className="btn1" disabled={bookPending} onClick={() => doBook(s.id)}>
                {rowBusy ? <Loader2 size={20} className="hx-spin" /> : <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 3.5c3 3.6 5.5 6.6 5.5 9.6a5.5 5.5 0 0 1-11 0c0-3 2.5-6 5.5-9.6z" /></svg>}
                {rowBusy ? 'Booking…' : 'Book cleaning'}
              </button>
            )}
            {d.isBooked && (
              <button className="btn2 done" onClick={() => doCancel(s.id)} aria-label="Cleaning booked for Monday. Click to cancel."><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>Cleaning Mon 14 Dec</button>
            )}
            <Popover
              align="end"
              width={290}
              label="Issue type"
              trigger={(p) => (
                <button {...p} type="button" className={myLog.length ? 'btn2 done' : 'btn2'}>
                  <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 4l9 16H3z" /><path d="M12 10v4.5M12 17.5v.2" /></svg>
                  {myLog.length ? `Issue logged · ${myLog.length}` : 'Log an issue'}
                </button>
              )}
            >
              {(close) => (
                <>
                  <div className="hx-label">What are you seeing on {s.id}?</div>
                  {ISSUE_TYPES.map((t) => (
                    <button key={t} type="button" role="menuitem" className="hx-mi" onClick={() => { close(); logIssue(s.id, t) }}><span>{t}</span></button>
                  ))}
                </>
              )}
            </Popover>
          </div>
        </div>
        <div className="fs" style={{ gridTemplateColumns: 'repeat(6, minmax(0, 1fr))', marginTop: 20 }}>
          <div className="fc"><div className="fl">Output now</div><div className="fv"><CountUp value={s.now} decimals={1} duration={500} /> kW</div></div>
          <div className="fc"><div className="fl">Expected now</div><div className="fv">7.4 kW</div></div>
          <div className="fc"><div className="fl">vs expected</div><div className="fv" style={{ color: d.vsColor }}>{signed(pct)}%</div></div>
          <div className="fc"><div className="fl">Today</div><div className="fv"><CountUp value={s.today} decimals={1} duration={500} /> kWh</div></div>
          <div className="fc"><div className="fl">Module temp</div><div className="fv"><CountUp value={s.temp} duration={500} /> °C</div></div>
          <div className="fc"><div className="fl">Last cleaned</div><div className="fv" style={{ color: d.cleanColor }}>{s.days} days ago</div></div>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '20px 32px', marginTop: 22 }}>
          <div style={{ flex: '1.3 1 440px', minWidth: 0 }}>
            <div style={{ fontSize: 15 }}>Last 7 days</div>
            <div className="cs" style={{ marginTop: 2 }}>kWh per day from this string</div>
            {!ready ? <div style={{ marginTop: 12 }}><Sk h={210} r={16} /></div> : (
              <div style={{ display: 'flex', marginTop: 12, height: 210 }}>
                {week.map((w, i) => (
                  <div key={w.lab} className={w.cls.replace('nohover', 'sg-col')} tabIndex={0} role="img" aria-label={`${w.lab}: ${w.v} kilowatt-hours`}
                    style={{ cursor: 'default', position: 'relative' }}
                    onMouseEnter={() => setHov(i)} onMouseLeave={() => setHov(null)} onFocus={() => setHov(i)} onBlur={() => setHov(null)}>
                    <span className="plot" style={{ display: 'block', height: 180 }}>
                      <span className="qrow" style={{ justifyContent: 'center', padding: 0 }}><span className="q w12"><span className={w.bcls + ' hx-grow-y'} style={{ height: w.h, transition: 'height .5s var(--hx-ease), background-color .12s', '--k': i } as React.CSSProperties} /></span></span>
                      <span className="vlab" style={{ bottom: w.lb, transition: 'bottom .5s var(--hx-ease)' }}>{w.v}</span>
                      {hov === i && (
                        <span className={'tip2' + (i > 3 ? ' l' : ' r')} style={{ bottom: Math.min(w.lb + 24, 140), [i > 3 ? 'right' : 'left']: 'calc(50% + 14px)' } as React.CSSProperties}>
                          <small>{w.lab}{i === week.length - 1 ? ' · so far' : ''}</small>
                          {w.v} kWh
                          <small style={{ marginBottom: 0, marginTop: 1 }}>{((w.site ? (+w.v / w.site) * 100 : 0)).toFixed(1)}% of site’s {w.site} kWh</small>
                        </span>
                      )}
                    </span>
                    <span className="xl">{w.lab}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
          <div style={{ flex: '1 1 340px', minWidth: 0 }}>
            <div className="flist">
              <div className="frow"><span>Pattern</span><span>{d.pattern}</span></div>
              <div className="frow"><span>Likely cause</span><span>{d.cause}</span></div>
              <div className="frow"><span>{d.gainLabel}</span><span>{d.gain}</span></div>
              {d.isBooked && <div className="frow"><span>Cleaning visit</span><span>{CLEANING_DAY} · {CONTRACTOR.tech}</span></div>}
              {myLog.map((x) => (
                <div key={x.id} className="frow hx-flash"><span>Logged {x.time} · {x.by}</span><span>{x.type}</span></div>
              ))}
            </div>
            <p className="why"><b>Why:</b> {d.why}</p>
          </div>
        </div>
      </section>

      <section className="card" aria-label="All strings">
        <div className="ct">All strings</div>
        <div className="cs">Output is compared with what each string should make in this light.</div>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '12px 16px', marginTop: 18 }}>
          <Seg label="Filter strings" options={tabs} value={tab} onChange={setTab} />
          <div style={{ flex: 1 }} />
          <label className="srch" style={{ width: 360, maxWidth: '100%' }}>
            <Search size={18} style={{ color: 'var(--n-5c)' }} aria-hidden="true" />
            <input type="search" placeholder="Find a string, inverter or roof" aria-label="Find a string" value={q} onChange={(e) => setQ(e.target.value)} />
          </label>
        </div>
        {!ready ? <CardSkeleton rows={5} /> : (
          <div style={{ overflowX: 'auto', marginTop: 12 }}>
            <table className="t" style={{ minWidth: 960 }}>
              <thead>
                <tr>
                  <Th k="id" label="String" w="17%" sort={sort} dir={dir} onSort={onSort} />
                  <Th k="now" label="Output now" w="16%" sort={sort} dir={dir} onSort={onSort} />
                  <Th k="vs" label="vs expected" w="11%" sort={sort} dir={dir} onSort={onSort} />
                  <Th k="today" label="Today" w="10%" sort={sort} dir={dir} onSort={onSort} />
                  <Th k="temp" label="Module temp" w="10%" sort={sort} dir={dir} onSort={onSort} />
                  <Th k="days" label="Last cleaned" w="11%" sort={sort} dir={dir} onSort={onSort} />
                  <Th k="status" label="Status" w="14%" sort={sort} dir={dir} onSort={onSort} />
                  <th scope="col" style={{ width: '11%' }}><span style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)' }}>Action</span></th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r, ri) => {
                  const rb = bookPending && busy === r.id
                  return (
                    <tr key={r.id} className={r.id === sel ? 'sg-sel' : undefined}>
                      <th scope="row"><button className="rowbtn" onClick={() => select(r.id, true)} aria-label={`Show detail for ${r.id}`}><div className="rid" style={{ fontSize: 15, color: 'var(--n-0a)', fontWeight: 500 }}>{r.id}</div><div className="sub2">{r.where}</div></button></th>
                      <td><div style={{ display: 'flex', alignItems: 'center', gap: 12 }}><span style={{ width: 52 }}>{r.now} kW</span><span className="trk"><span className="hx-grow-x" style={{ width: r.w, background: r.barColor, '--k': ri } as React.CSSProperties} /></span></div></td>
                      <td>{r.bad && <span className="chip cp">{r.vs}</span>}{r.ok && <span style={{ color: 'var(--n-6b)' }}>{r.vs}</span>}</td>
                      <td>{r.today} kWh</td>
                      <td>{r.temp} °C</td>
                      <td style={{ color: r.cleanColor }}>{r.cleaned}</td>
                      <td><span className={r.stCls}>{r.ok && <span className="ldot" />}{r.status}</span></td>
                      <td style={{ textAlign: 'right', paddingRight: 0 }}>
                        <div className="sg-act">
                          {r.canBook && <button className="pg" disabled={bookPending} onClick={() => doBook(r.id)} aria-label={`Book cleaning for ${r.id}`}>{rb && <Loader2 size={14} className="hx-spin" />}{rb ? 'Booking…' : 'Book cleaning'}</button>}
                          {r.isBooked && <button className="lnk" onClick={() => doCancel(r.id)} aria-label={`Cancel cleaning for ${r.id}`}>Undo</button>}
                          <Menu
                            label={`Actions for ${r.id}`}
                            items={[
                              { label: 'Show detail', icon: <Layers size={16} />, onSelect: () => select(r.id, true) },
                              { label: 'View panels', icon: <Layers size={16} />, onSelect: () => { void navigate('/panels', { viewTransition: true }) } },
                              'sep',
                              r.bad
                                ? (r.isBooked
                                  ? { label: 'Cancel cleaning', icon: <X size={16} />, onSelect: () => doCancel(r.id), danger: true }
                                  : { label: 'Book cleaning', icon: <Droplets size={16} />, onSelect: () => doBook(r.id), disabled: bookPending })
                                : { label: 'No cleaning needed', icon: <Droplets size={16} />, onSelect: () => undefined, disabled: true },
                              { label: 'Copy string ID', icon: <Copy size={16} />, onSelect: () => copyId(r.id) },
                            ]}
                          />
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
            {rows.length === 0 && (
              <Empty
                icon={<Search size={22} />}
                title={query ? `No strings match “${q.trim()}”` : 'No strings in this view'}
                body="Try a string number such as S-07, an inverter like INV-C, or a roof name."
                action={<button className="btn2" onClick={clearFilters}>Clear filters</button>}
              />
            )}
          </div>
        )}
      </section>
    </>
  )
}
