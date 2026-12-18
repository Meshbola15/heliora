import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import './experience.css'
import './theme.css'
import './state/theme'
import App from './App.tsx'

// A tab left open across a deploy asks for files that no longer exist. Reload
// to pick up the new build, at most once every 10 seconds.
window.addEventListener('vite:preloadError', (e) => {
  const last = Number(sessionStorage.getItem('heliora:reloaded') ?? 0)
  if (Date.now() - last < 10_000) return
  sessionStorage.setItem('heliora:reloaded', String(Date.now()))
  e.preventDefault()
  window.location.reload()
})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
