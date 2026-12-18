import { useEffect, useState } from 'react'
import { INTRO_OUT } from '../ui/motion'
import { ORG } from '../data/org'
import { preloading } from './preload'

const KEY = 'heliora:intro'

/**
 * Once per session, after signing in: the mark pops in, the sun rises inside it,
 * then it opens onto the page. Skipped when the preloader has just played.
 */
export default function Intro() {
  const [phase, setPhase] = useState<'in' | 'out' | 'done'>(() =>
    sessionStorage.getItem(KEY) || preloading() || window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'done' : 'in')
  // Entrances on the page wait for this.
  useEffect(() => { if (phase !== 'in' && !preloading()) window.dispatchEvent(new Event(INTRO_OUT)) }, [phase])
  useEffect(() => {
    sessionStorage.setItem(KEY, '1')
    if (phase === 'done') return
    const a = window.setTimeout(() => setPhase('out'), 1400)
    const b = window.setTimeout(() => setPhase('done'), 2500)
    return () => { window.clearTimeout(a); window.clearTimeout(b) }
  }, [phase])
  if (phase === 'done') return null
  return (
    <div className={`hx-intro ${phase === 'out' ? 'out' : ''}`} onClick={() => setPhase('done')} aria-hidden="true">
      <div>
        <div className="hx-intro-mark" style={{ margin: '0 auto' }}>
          <svg width="50" height="50" viewBox="0 0 24 24" fill="none">
            <g className="sun"><path d="M5 16.5a7 7 0 0 1 14 0z" fill="#0A0A0A" /><path d="M12 4.5v2.6M5.3 7.6l1.8 1.8M18.7 7.6l-1.8 1.8" stroke="#0A0A0A" strokeWidth="2" strokeLinecap="round" /></g>
            <path d="M3 19.5h18" stroke="#0A0A0A" strokeWidth="2" strokeLinecap="round" />
          </svg>
        </div>
        <div className="hx-intro-word">Heliora</div>
        <div className="hx-intro-sub">{ORG.name} · Westgate Depot</div>
      </div>
    </div>
  )
}
