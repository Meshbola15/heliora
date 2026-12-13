import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, Loader2, MailCheck } from 'lucide-react'
import AuthLayout from './AuthLayout'
import { useAuth } from '../state/auth'

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export default function Forgot() {
  const { requestReset } = useAuth()
  const [email, setEmail] = useState('')
  const [busy, setBusy] = useState(false)
  const [sent, setSent] = useState<string | null>(null)
  const [touched, setTouched] = useState(false)
  const bad = touched && !EMAIL.test(email.trim())

  const submit = async (e: FormEvent) => {
    e.preventDefault(); setTouched(true)
    if (!EMAIL.test(email.trim())) return
    setBusy(true)
    await requestReset(email)
    setBusy(false); setSent(email.trim())
  }

  if (sent) return (
    <AuthLayout>
      <div className="au-mark ok"><MailCheck size={28} /></div>
      <h1 className="au-h" style={{ marginTop: 24 }}>Check your inbox</h1>
      {/* Same message whether or not the account exists, so the form can’t be used to discover accounts. */}
      <p className="au-sub">If <b>{sent}</b> has a Heliora account, a reset link is on its way. The link works once and expires in 30 minutes.</p>
      <div className="au-meta">
        <div><span>Sent from</span><span>no-reply@heliora.energy</span></div>
        <div><span>Subject</span><span>Reset your Heliora password</span></div>
      </div>
      <div className="au-actions">
        <Link to="/login" viewTransition className="btn1 au-btn">Back to sign in</Link>
        <button type="button" className="btn2 au-btn" onClick={() => { setSent(null); setTouched(false) }}>Use a different email</button>
      </div>
    </AuthLayout>
  )

  return (
    <AuthLayout>
      <Link to="/login" viewTransition className="au-back"><ArrowLeft size={16} />Back to sign in</Link>
      <h1 className="au-h" style={{ marginTop: 28 }}>Reset your password</h1>
      <p className="au-sub">Enter your work email and we’ll send you a link to choose a new password. SSO users reset theirs through Northvale IT.</p>
      <form onSubmit={submit} noValidate>
        <div className="au-fields">
          <label className="fld">
            <span className="lbl">Work email</span>
            <input className={bad ? 'inp au-bad' : 'inp'} type="email" autoComplete="username" autoFocus value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@northvale.co" aria-invalid={bad} />
            {bad && <span className="au-field-err">{email.trim() ? 'Enter a full email address, like name@northvale.co.' : 'Enter your work email.'}</span>}
          </label>
          <button type="submit" className="btn1 au-btn" disabled={busy}>{busy ? <><Loader2 size={18} className="hx-spin" />Sending link…</> : 'Send reset link'}</button>
        </div>
      </form>
    </AuthLayout>
  )
}
