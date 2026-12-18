import { createContext, useContext } from 'react'
import type { Person } from '../data/org'

export type SignOutReason = 'manual' | 'expired' | 'all-devices'

export type SignInResult =
  | { ok: true; needsCode: true; maskedEmail: string }
  | { ok: false; error: string; locked?: boolean }

export type VerifyResult = { ok: true } | { ok: false; error: string; restart?: boolean }

export type AuthState = {
  user: Person | null
  /** When the current session started (ms since epoch). */
  since: number | null
  /** Set between a correct password and a correct verification code. */
  pending: { email: string; maskedEmail: string; remember: boolean } | null
  signIn: (email: string, password: string, remember: boolean) => Promise<SignInResult>
  signInSso: () => Promise<void>
  verify: (code: string) => Promise<VerifyResult>
  resendCode: () => Promise<void>
  cancelPending: () => void
  requestReset: (email: string) => Promise<void>
  signOut: (reason?: SignOutReason) => void
  lastSignOut: SignOutReason | null
}

export const AuthContext = createContext<AuthState | null>(null)

export function useAuth(): AuthState {
  const v = useContext(AuthContext)
  if (!v) throw new Error('useAuth must be used inside <AuthProvider>')
  return v
}

/** Demo credentials. The backend is simulated in the browser. */
export const DEMO = { email: 'amara.okafor@northvale.co', password: 'westgate-2026', code: '482913' }
export const MAX_ATTEMPTS = 5

/** The signed-in person. Only call inside the signed-in frame. */
export function useMe() {
  const { user } = useAuth()
  if (!user) throw new Error('useMe needs a signed-in user')
  return user
}

/** Where to go after signing in: the page that sent you here, if it is one of ours. */
export function nextPath(params: URLSearchParams) {
  const n = params.get('next')
  return n && n !== '/' && n.startsWith('/') && !n.startsWith('//') ? n : '/overview'
}

/** "just now", "12 min ago", "3 h ago": relative, so it never disagrees with the site clock. */
export function ago(ms: number, now = Date.now()) {
  const m = Math.floor((now - ms) / 60000)
  if (m < 1) return 'just now'
  if (m < 60) return `${m} min ago`
  return `${Math.floor(m / 60)} h ago`
}
