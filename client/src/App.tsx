import { useEffect } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import Overview from './pages/Overview'
import Production from './pages/Production'
import Storage from './pages/Storage'
import Strings from './pages/Strings'
import Panels from './pages/Panels'
import Billing from './pages/Billing'
import Settings from './pages/Settings'

const TITLES: Record<string, string> = {
  '/': 'Site overview', '/production': 'Production', '/storage': 'Storage', '/strings': 'Strings',
  '/panels': 'Panels', '/billing': 'Billing', '/settings': 'Settings',
}

function PageEffects() {
  const { pathname, hash } = useLocation()
  useEffect(() => {
    document.title = `Heliora — ${TITLES[pathname] ?? 'Dashboard'}`
    if (!hash) window.scrollTo(0, 0)
  }, [pathname, hash])
  return null
}

export default function App() {
  return (
    <BrowserRouter>
      <PageEffects />
      <Routes>
        <Route path="/" element={<Overview />} />
        <Route path="/production" element={<Production />} />
        <Route path="/storage" element={<Storage />} />
        <Route path="/strings" element={<Strings />} />
        <Route path="/panels" element={<Panels />} />
        <Route path="/billing" element={<Billing />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  )
}
