import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Sparkles } from 'lucide-react'
import { Logo } from '../shell/Header'
import { ORG, PRODUCT } from '../data/org'
import { useApp } from '../state/context'
import './auth.css'

const ROWS = 6, COLS = 12

/** Split layout shared by every signed-out screen: form on the left, product panel on the right. */
export default function AuthLayout({ children }: { children: ReactNode }) {
  const { toast } = useApp()
  return (
    <div className="au">
      <div className="au-col">
        <div className="au-top">
          <Link to="/login" viewTransition style={{ display: 'flex', alignItems: 'center', gap: 12 }} aria-label="Heliora sign in">
            <Logo />
            <span style={{ fontSize: 27, letterSpacing: '-0.03em' }}>Heliora</span>
          </Link>
          <button type="button" className="au-link" onClick={() => toast({ title: 'Support request opened', sub: `${ORG.accountManager}, your account manager, replies within the hour.`, tone: 'success' })}>
            Need help?
          </button>
        </div>
        <main className="au-main">
          <div className="au-form">{children}</div>
        </main>
        <div className="au-foot">
          <span>© 2026 Heliora Energy Systems · v{PRODUCT.version}</span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}><span className="ldot hx-live" />All systems operational</span>
        </div>
      </div>

      <aside className="au-panel" aria-hidden="true">
        <div>
          <span className="au-panel-tag"><i />Heliora {PRODUCT.edition}</span>
          <h2>Every kilowatt on the roof, <span>accounted for.</span></h2>
          <p>Production, storage, strings and savings for every site in one place, with alerts that say what went wrong and what to do next.</p>
        </div>
        <div className="au-array">
          {Array.from({ length: ROWS * COLS }, (_, k) => (
            <span key={k} className="au-cell" style={{ ['--c' as string]: k % COLS, ['--r' as string]: Math.floor(k / COLS) }} />
          ))}
        </div>
        <div className="au-news">
          <span className="ic"><Sparkles size={17} /></span>
          <div>
            <b>New in {PRODUCT.version}: panel-level hot-spot detection</b>
            <span>Heliora now flags single modules running hot before they show up in string output, and can raise a repair ticket with your contractor in one step.</span>
          </div>
        </div>
      </aside>
    </div>
  )
}
