import { ME, ORG } from '../data/org'
import { Logo } from './Header'

export default function SignedOut({ onSignIn }: { onSignIn: () => void }) {
  return (
    <div className="hx-center">
      <section className="card" style={{ maxWidth: 440, padding: 32, animation: 'hx-rise 700ms var(--hx-ease) both' }}>
        <Logo />
        <h1 style={{ margin: '22px 0 0', fontSize: 34, fontWeight: 500, letterSpacing: '-0.03em' }}>You’re signed out</h1>
        <p className="cs" style={{ fontSize: 15.5, marginTop: 10 }}>Your session for {ORG.name} has ended. Sign in again to keep an eye on Westgate Depot.</p>
        <button type="button" className="btn1" style={{ marginTop: 24, paddingLeft: 22 }} onClick={onSignIn}>Continue as {ME.name}</button>
        <div className="cs" style={{ marginTop: 16, fontSize: 13 }}>Single sign-on · northvale.co</div>
      </section>
    </div>
  )
}
