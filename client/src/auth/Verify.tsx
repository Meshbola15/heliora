import { useEffect, useRef, useState, type ClipboardEvent, type KeyboardEvent } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowLeft, Loader2 } from 'lucide-react'
import AuthLayout from './AuthLayout'
import { DEMO, nextPath, useAuth } from '../state/auth'
import { useApp } from '../state/context'
import { ErrorNote } from '../ui/Layout'

const LEN = 6
const COOLDOWN = 30

/** Second step: a six-digit code emailed after a correct password. */
export default function Verify() {
  const { user, pending, verify, resendCode, cancelPending } = useAuth()
  const { toast } = useApp()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const [digits, setDigits] = useState<string[]>(() => Array(LEN).fill(''))
  const [state, setState] = useState<'idle' | 'busy' | 'bad' | 'good'>('idle')
  const [error, setError] = useState<string | null>(null)
  const [wait, setWait] = useState(COOLDOWN)
  const [resending, setResending] = useState(false)
  const boxes = useRef<(HTMLInputElement | null)[]>([])

  useEffect(() => {
    if (wait <= 0) return
    const t = window.setTimeout(() => setWait((w) => w - 1), 1000)
    return () => window.clearTimeout(t)
  }, [wait])

  // Boxes are disabled while a code is checked; once re-enabled after a miss, put the caret back in the first one.
  useEffect(() => { if (state === 'bad') boxes.current[0]?.focus() }, [state])

  if (user && state !== 'good') return <Navigate to={nextPath(params)} replace />
  if (!pending && !user) return <Navigate to={`/login${params.toString() ? `?${params}` : ''}`} replace />

  const submit = async (code: string) => {
    setState('busy'); setError(null)
    const r = await verify(code)
    if (r.ok) {
      setState('good')
      window.setTimeout(() => navigate(nextPath(params), { replace: true, viewTransition: true }), 450)
      return
    }
    setState('bad'); setError(r.error)
    if (r.restart) {
      toast({ title: 'Sign-in restarted', sub: r.error, tone: 'error' })
      navigate(`/login${params.toString() ? `?${params}` : ''}`, { replace: true, viewTransition: true })
      return
    }
    setDigits(Array(LEN).fill(''))
  }

  const set = (i: number, raw: string) => {
    const v = raw.replace(/\D/g, '')
    if (!v) { setDigits((d) => d.map((x, k) => (k === i ? '' : x))); return }
    const next = [...digits]
    // Typing into a box may carry several digits (autofill from SMS/email).
    for (let k = 0; k < v.length && i + k < LEN; k++) next[i + k] = v[k]
    setDigits(next)
    if (state === 'bad') setState('idle')
    const focus = Math.min(i + v.length, LEN - 1)
    boxes.current[focus]?.focus()
    if (next.every(Boolean)) void submit(next.join(''))
  }
  const onKey = (i: number, e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !digits[i] && i > 0) { boxes.current[i - 1]?.focus(); setDigits((d) => d.map((x, k) => (k === i - 1 ? '' : x))) }
    if (e.key === 'ArrowLeft' && i > 0) boxes.current[i - 1]?.focus()
    if (e.key === 'ArrowRight' && i < LEN - 1) boxes.current[i + 1]?.focus()
  }
  const onPaste = (e: ClipboardEvent<HTMLInputElement>) => {
    const v = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, LEN)
    if (!v) return
    e.preventDefault(); set(0, v)
  }
  const resend = async () => {
    setResending(true)
    await resendCode()
    setResending(false); setWait(COOLDOWN); setError(null); setState('idle'); setDigits(Array(LEN).fill(''))
    boxes.current[0]?.focus()
    toast({ title: 'New code sent', sub: `Check ${pending?.maskedEmail}. Earlier codes no longer work.`, tone: 'success' })
  }

  return (
    <AuthLayout>
      <button type="button" className="au-back" onClick={() => { cancelPending(); navigate('/login', { viewTransition: true }) }}><ArrowLeft size={16} />Use a different account</button>
      <h1 className="au-h" style={{ marginTop: 28 }}>Check your email</h1>
      <p className="au-sub">We sent a 6-digit code to <b>{pending?.maskedEmail}</b>. It expires in 10 minutes.</p>

      <div className={`au-otp ${state === 'bad' ? 'bad' : state === 'good' ? 'good' : ''}`} role="group" aria-label="Verification code">
        {digits.map((d, i) => (
          <input key={i} ref={(el) => { boxes.current[i] = el }} className={d ? 'filled' : ''} inputMode="numeric" autoComplete={i === 0 ? 'one-time-code' : 'off'}
            maxLength={LEN} value={d} autoFocus={i === 0} disabled={state === 'busy' || state === 'good'} aria-label={`Digit ${i + 1} of ${LEN}`}
            onChange={(e) => set(i, e.target.value)} onKeyDown={(e) => onKey(i, e)} onPaste={onPaste} onFocus={(e) => e.target.select()} />
        ))}
      </div>

      <div style={{ marginTop: 16, minHeight: 24, fontSize: 14.5, color: 'var(--n-4d)', display: 'flex', alignItems: 'center', gap: 8 }} aria-live="polite">
        {state === 'busy' && <><Loader2 size={16} className="hx-spin" />Checking code…</>}
        {state === 'good' && <span style={{ color: 'var(--green-ink)' }}>Verified. Opening Westgate Depot…</span>}
      </div>
      {error && state === 'bad' && <ErrorNote>{error}</ErrorNote>}

      <div className="au-row" style={{ marginTop: 20 }}>
        <span style={{ fontSize: 14.5, color: 'var(--n-4d)' }}>Didn’t get it?</span>
        {wait > 0
          ? <span style={{ fontSize: 14.5, color: 'var(--n-8a)', fontVariantNumeric: 'tabular-nums' }}>Resend in 0:{String(wait).padStart(2, '0')}</span>
          : <button type="button" className="au-link" onClick={resend} disabled={resending}>{resending ? 'Sending…' : 'Resend code'}</button>}
      </div>

      <div className="au-demo">
        <span>Demo code: <code>{DEMO.code}</code></span>
        <button type="button" className="au-link" onClick={() => set(0, DEMO.code)} disabled={state === 'busy' || state === 'good'}>Fill in</button>
      </div>
      <p className="au-sub" style={{ fontSize: 13.5, marginTop: 20 }}>Lost access to your email? <Link to="/forgot-password" className="au-link" style={{ fontSize: 13.5 }}>Contact your workspace owner</Link>.</p>
    </AuthLayout>
  )
}
