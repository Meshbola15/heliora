import { useState, type FormEvent, type KeyboardEvent } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowRight, Eye, EyeOff, Loader2, TriangleAlert } from 'lucide-react'
import AuthLayout from './AuthLayout'
import { DEMO, nextPath, useAuth } from '../state/auth'
import { ErrorNote } from '../ui/Layout'

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export default function Login() {
  const { user, signIn, signInSso, signOut } = useAuth()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [remember, setRemember] = useState(true)
  const [show, setShow] = useState(false)
  const [caps, setCaps] = useState(false)
  const [busy, setBusy] = useState<'pw' | 'sso' | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [locked, setLocked] = useState(false)
  const [touched, setTouched] = useState(false)

  // The site opens here even with a live session: offer to carry on, or switch account.
  const [resume, setResume] = useState(!!user && !params.get('next'))

  if (user && resume) {
    return (
      <AuthLayout>
        <div className="au-eyebrow">Welcome back</div>
        <h1 className="au-h">Good to see you, {user.name.split(' ')[0]}</h1>
        <p className="au-sub">You’re still signed in as <b>{user.email}</b>.</p>
        <div className="au-actions">
          <button type="button" className="btn1 au-btn" autoFocus onClick={() => navigate(nextPath(params), { viewTransition: true })}>Continue to dashboard<ArrowRight size={18} className="hx-nudge" /></button>
          <button type="button" className="btn2 au-sso" style={{ marginTop: 0 }} onClick={() => { setResume(false); signOut() }}>Use a different account</button>
        </div>
      </AuthLayout>
    )
  }
  if (user) return <Navigate to={nextPath(params)} replace />

  const emailErr = touched && !EMAIL.test(email.trim()) ? (email.trim() ? 'Enter a full email address, like name@northvale.co.' : 'Enter your work email.') : null
  const pwErr = touched && !password ? 'Enter your password.' : null
  const next = params.toString() ? `?${params.toString()}` : ''

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setTouched(true)
    if (!EMAIL.test(email.trim()) || !password || busy) return
    setBusy('pw'); setError(null)
    const r = await signIn(email, password, remember)
    setBusy(null)
    if (r.ok) navigate(`/login/verify${next}`, { viewTransition: true })
    else { setError(r.error); setLocked(!!r.locked); setPassword('') }
  }
  const sso = async () => {
    setBusy('sso'); setError(null)
    await signInSso()
    navigate(nextPath(params), { replace: true, viewTransition: true })
  }
  const onKey = (e: KeyboardEvent<HTMLInputElement>) => setCaps(e.getModifierState('CapsLock'))

  return (
    <AuthLayout>
      <div className="au-eyebrow">{params.get('next') ? 'Sign in to continue' : 'Welcome back'}</div>
      <h1 className="au-h">Sign in to Heliora</h1>
      <p className="au-sub">Use your Northvale work account. Sessions last 12 hours.</p>

      <button type="button" className="btn2 au-sso" onClick={sso} disabled={!!busy}>
        {busy === 'sso' ? <><Loader2 size={18} className="hx-spin" />Redirecting to northvale.okta.com…</> : <><span className="k">N</span>Continue with Northvale SSO</>}
      </button>
      <div className="au-or">or with email and password</div>

      <form onSubmit={submit} noValidate>
        <div className="au-fields">
          {error && <ErrorNote>{error}{locked && <> <Link to="/forgot-password" viewTransition className="au-link" style={{ color: 'var(--red-ink-2)' }}>Reset password</Link></>}</ErrorNote>}
          <label className="fld">
            <span className="lbl">Work email</span>
            <input className={emailErr ? 'inp au-bad' : 'inp'} type="email" autoComplete="username" autoFocus value={email}
              onChange={(e) => setEmail(e.target.value)} placeholder="name@northvale.co" aria-invalid={!!emailErr} />
            {emailErr && <span className="au-field-err">{emailErr}</span>}
          </label>
          <label className="fld">
            <span className="au-row"><span className="lbl">Password</span><Link to="/forgot-password" viewTransition className="au-link" style={{ fontSize: 13.5 }}>Forgot password?</Link></span>
            <span className="au-pw">
              <input className={pwErr ? 'inp au-bad' : 'inp'} type={show ? 'text' : 'password'} autoComplete="current-password" value={password}
                onChange={(e) => setPassword(e.target.value)} onKeyUp={onKey} onKeyDown={onKey} aria-invalid={!!pwErr} />
              <button type="button" className="au-eye" onClick={() => setShow((s) => !s)} aria-label={show ? 'Hide password' : 'Show password'}>
                {show ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </span>
            {pwErr && <span className="au-field-err">{pwErr}</span>}
            {caps && <span className="au-caps"><TriangleAlert size={14} />Caps Lock is on</span>}
          </label>
          <label className="au-check">
            <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
            Keep me signed in on this device
          </label>
          <button type="submit" className="btn1 au-btn" disabled={!!busy || locked}>
            {busy === 'pw' ? <><Loader2 size={18} className="hx-spin" />Signing in…</> : <>Sign in<ArrowRight size={18} className="hx-nudge" /></>}
          </button>
        </div>
      </form>

      <div className="au-demo">
        <span style={{ display: 'grid', gap: 2 }}><span>Demo email <code>{DEMO.email}</code></span><span>Password <code>{DEMO.password}</code></span></span>
        <button type="button" className="au-link" onClick={() => { setEmail(DEMO.email); setPassword(DEMO.password); setTouched(false); setError(null) }}>Fill in</button>
      </div>
    </AuthLayout>
  )
}
