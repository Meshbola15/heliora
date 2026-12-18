import { useSyncExternalStore } from 'react'

/** What the person chose. 'system' follows the operating system. */
export type ThemePref = 'light' | 'dark' | 'system'
export type Theme = 'light' | 'dark'

const KEY = 'hx-theme'
const media = window.matchMedia('(prefers-color-scheme: dark)')
const listeners = new Set<() => void>()

const read = (): ThemePref => {
  const v = localStorage.getItem(KEY)
  return v === 'light' || v === 'dark' ? v : 'system'
}

let pref: ThemePref = read()
const resolve = (p: ThemePref): Theme => (p === 'system' ? (media.matches ? 'dark' : 'light') : p)

// Remember where the last press was, so the new theme can open from there.
window.addEventListener('pointerdown', (e) => {
  document.documentElement.style.setProperty('--hx-ox', `${e.clientX}px`)
  document.documentElement.style.setProperty('--hx-oy', `${e.clientY}px`)
}, { passive: true, capture: true })

function apply(animate: boolean) {
  const next = resolve(pref)
  const root = document.documentElement
  if (root.dataset.theme === next) return
  const swap = () => { root.dataset.theme = next }
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  if (animate && !still && document.startViewTransition) {
    root.classList.add('hx-theme-swap')
    document.startViewTransition(swap).finished.finally(() => root.classList.remove('hx-theme-swap'))
  } else swap()
}

const emit = () => listeners.forEach((l) => l())

media.addEventListener('change', () => { if (pref === 'system') { apply(true); emit() } })
// Keep other tabs in step.
window.addEventListener('storage', (e) => { if (e.key === KEY) { pref = read(); apply(false); emit() } })
apply(false)

export function setThemePref(p: ThemePref) {
  pref = p
  if (p === 'system') localStorage.removeItem(KEY)
  else localStorage.setItem(KEY, p)
  apply(true)
  emit()
}

/** Flips between light and dark, pinning the choice. */
export const toggleTheme = () => setThemePref(resolve(pref) === 'dark' ? 'light' : 'dark')

const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l) } }

export function useTheme() {
  // The snapshot carries the resolved theme too, so an OS switch under 'system' re-renders.
  const snap = useSyncExternalStore(subscribe, () => `${pref}:${resolve(pref)}`)
  const [p, theme] = snap.split(':') as [ThemePref, Theme]
  return { pref: p, theme, setPref: setThemePref, toggle: toggleTheme }
}
