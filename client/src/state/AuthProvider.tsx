import { useCallback, useMemo, useRef, useState, type ReactNode } from 'react'
import { AuthContext, DEMO, MAX_ATTEMPTS, type AuthState, type SignInResult, type SignOutReason, type VerifyResult } from './auth'
import { PEOPLE, type Person } from '../data/org'

const KEY = 'heliora:session'
const wait = (ms: number) => new Promise((r) => window.setTimeout(r, ms))

type Stored = { id: string; since: number }
/** Sessions end after 12 hours, like most enterprise identity providers. */
const MAX_AGE = 12 * 60 * 60 * 1000

function load(): { session: Stored | null; expired: boolean } {
  try {
    const raw = localStorage.getItem(KEY) ?? sessionStorage.getItem(KEY)
    const s = raw ? (JSON.parse(raw) as Stored) : null
    if (!s || !PEOPLE.some((p) => p.id === s.id)) return { session: null, expired: false }
    if (Date.now() - s.since > MAX_AGE) {
      localStorage.removeItem(KEY); sessionStorage.removeItem(KEY)
      return { session: null, expired: true }
    }
    return { session: s, expired: false }
  } catch {
    return { session: null, expired: false }
  }
}

function mask(email: string) {
  const [name, domain] = email.split('@')
  return `${name.slice(0, 2)}${'•'.repeat(Math.max(3, name.length - 3))}${name.slice(-1)}@${domain}`
}

/**
 * Simulated identity service. Behaves like a real one where it matters to the
 * interface: generic errors (no account enumeration), lockout after repeated
 * failures, a second factor, a resend cooldown, and remembered devices.
 */
export default function AuthProvider({ children }: { children: ReactNode }) {
  const [initial] = useState(load)
  const [session, setSession] = useState<Stored | null>(initial.session)
  const [pending, setPending] = useState<AuthState['pending']>(null)
  const [lastSignOut, setLastSignOut] = useState<SignOutReason | null>(initial.expired ? 'expired' : null)
  const attempts = useRef(0)
  const codeAttempts = useRef(0)

  const start = useCallback((id: string, remember: boolean) => {
    const s = { id, since: Date.now() }
    localStorage.removeItem(KEY); sessionStorage.removeItem(KEY)
    ;(remember ? localStorage : sessionStorage).setItem(KEY, JSON.stringify(s))
    setSession(s); setPending(null); setLastSignOut(null)
    attempts.current = 0; codeAttempts.current = 0
  }, [])

  const signIn = useCallback(async (email: string, password: string, remember: boolean): Promise<SignInResult> => {
    await wait(900)
    if (attempts.current >= MAX_ATTEMPTS) {
      return { ok: false, locked: true, error: 'Too many attempts. Sign-in is paused for 15 minutes, or reset your password to get back in now.' }
    }
    const person = PEOPLE.find((p) => p.email.toLowerCase() === email.trim().toLowerCase())
    if (!person || password !== DEMO.password) {
      attempts.current += 1
      const left = MAX_ATTEMPTS - attempts.current
      if (left <= 0) return { ok: false, locked: true, error: 'Too many attempts. Sign-in is paused for 15 minutes, or reset your password to get back in now.' }
      return { ok: false, error: `That email and password don’t match. ${left} attempt${left === 1 ? '' : 's'} left before sign-in is paused.` }
    }
    const maskedEmail = mask(person.email)
    setPending({ email: person.email, maskedEmail, remember })
    codeAttempts.current = 0
    return { ok: true, needsCode: true, maskedEmail }
  }, [])

  const verify = useCallback(async (code: string): Promise<VerifyResult> => {
    await wait(800)
    if (!pending) return { ok: false, restart: true, error: 'Your sign-in timed out. Enter your password again.' }
    if (code !== DEMO.code) {
      codeAttempts.current += 1
      if (codeAttempts.current >= 3) { setPending(null); return { ok: false, restart: true, error: 'Too many incorrect codes. Start again to get a new one.' } }
      return { ok: false, error: 'That code isn’t right. Check the latest email and try again.' }
    }
    const person = PEOPLE.find((p) => p.email === pending.email)!
    start(person.id, pending.remember)
    return { ok: true }
  }, [pending, start])

  const signInSso = useCallback(async () => {
    await wait(1400)
    start(PEOPLE[0].id, true)
  }, [start])

  const resendCode = useCallback(async () => { await wait(700); codeAttempts.current = 0 }, [])
  const cancelPending = useCallback(() => setPending(null), [])
  const requestReset = useCallback(async () => { await wait(1000) }, [])

  const signOut = useCallback((reason: SignOutReason = 'manual') => {
    localStorage.removeItem(KEY); sessionStorage.removeItem(KEY)
    sessionStorage.removeItem('heliora:intro')
    setSession(null); setPending(null); setLastSignOut(reason)
  }, [])

  const user: Person | null = session ? PEOPLE.find((p) => p.id === session.id) ?? null : null
  const value = useMemo<AuthState>(() => ({
    user, since: session?.since ?? null, pending, signIn, signInSso, verify, resendCode, cancelPending, requestReset, signOut, lastSignOut,
  }), [user, session, pending, signIn, signInSso, verify, resendCode, cancelPending, requestReset, signOut, lastSignOut])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
