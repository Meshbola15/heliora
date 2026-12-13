import { Check } from 'lucide-react'
import type { Site } from '../data/org'
import { useApp } from '../state/context'

const STEPS: Record<string, [string, string, boolean][]> = {
  efx: [
    ['Structural survey', 'Passed · 14 Aug 2026', true],
    ['Array installed', '215 modules · 28 Nov 2026', true],
    ['Inverters energised', '3 × Tavrin TX-30 · 9 Dec 2026', true],
    ['Utility witness test', 'Booked for 7 Jan 2027', false],
    ['First telemetry in Heliora', 'Expected 14 Jan 2027', false],
  ],
  phw: [
    ['Feasibility study', 'Approved · Oct 2026', true],
    ['Structural survey', 'Booked for Feb 2027', false],
    ['Installation', 'Planned Q2 2027', false],
    ['First telemetry in Heliora', 'Planned Q3 2027', false],
  ],
}

/** What a site that is not producing data yet looks like. */
export default function SiteState({ site }: { site: Site }) {
  const { setSiteId } = useApp()
  return (
    <>
      <div className="ph">
        <div>
          <div className="d">{site.code} · {site.status === 'commissioning' ? 'Commissioning' : 'Planned'}</div>
          <h1>{site.name} isn’t live yet</h1>
        </div>
      </div>
      <section className="card" style={{ maxWidth: 720 }}>
        <div className="ct">{site.city}</div>
        <div className="cs">{site.capacity}. {site.note}</div>
        <ol className="hx-steps">
          {(STEPS[site.id] ?? []).map(([t, d, done], k) => (
            <li key={t} className={done ? 'done' : ''} style={{ ['--k' as string]: k }}>
              <span className="hx-step-m">{done ? <Check size={15} /> : k + 1}</span>
              <span><b>{t}</b><small>{d}</small></span>
            </li>
          ))}
        </ol>
        <button type="button" className="btn1" style={{ paddingLeft: 22 }} onClick={() => setSiteId('wgd')}>Back to Westgate Depot</button>
      </section>
    </>
  )
}
