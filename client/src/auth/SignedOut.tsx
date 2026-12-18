import { Link, Navigate } from 'react-router-dom'
import { Clock, LogOut, ShieldCheck } from 'lucide-react'
import AuthLayout from './AuthLayout'
import { useAuth } from '../state/auth'

const COPY = {
  manual: { icon: <LogOut size={26} />, cls: '', title: 'You’re signed out', body: 'Your session on this device has ended. Alerts still go to your email while you’re away.' },
  'all-devices': { icon: <ShieldCheck size={26} />, cls: 'ok', title: 'Signed out everywhere', body: 'Every Heliora session for your account has ended, including the mobile app. Anyone using those devices will need your password and a code to get back in.' },
  expired: { icon: <Clock size={26} />, cls: 'warn', title: 'Your session expired', body: 'For security, Heliora signs you out after 12 hours. Sign in again to carry on where you left off.' },
} as const

export default function SignedOut() {
  const { user, lastSignOut } = useAuth()
  if (user) return <Navigate to="/overview" replace />
  const c = COPY[lastSignOut ?? 'manual']
  return (
    <AuthLayout>
      <div className={`au-mark ${c.cls}`}>{c.icon}</div>
      <h1 className="au-h" style={{ marginTop: 24 }}>{c.title}</h1>
      <p className="au-sub">{c.body}</p>
      <div className="au-actions">
        <Link to="/login" viewTransition className="btn1 au-btn">Sign in again</Link>
      </div>
      <div className="au-meta" style={{ marginTop: 28 }}>
        <div><span>Account</span><span>Northvale Cold Chain</span></div>
        <div><span>Signed out</span><span>Just now · {lastSignOut === 'all-devices' ? 'all devices' : 'this device'}</span></div>
      </div>
    </AuthLayout>
  )
}
