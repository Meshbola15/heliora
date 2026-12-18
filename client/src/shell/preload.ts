import { INTRO_OUT, still } from '../ui/motion'

const SEEN = 'heliora:preloaded'
const wait = (ms: number) => new Promise<void>((r) => window.setTimeout(r, ms))

/** True while the preloader in index.html still covers the page. */
export const preloading = () => !!document.querySelector('#preload:not(.out)')

/**
 * Clears the preloader once the first page is ready: lets the sunrise finish,
 * lights the last cells, then opens the sun onto the page.
 */
export function finishPreload() {
  const el = document.getElementById('preload')
  if (!el || el.dataset.done) return
  el.dataset.done = '1'
  void run(el)
}

async function run(el: HTMLElement) {
  const quiet = still()
  // Repeat loads in a session play at double speed (see --k in index.html).
  const full = el.classList.contains('quick') ? 950 : 1900
  const left = quiet ? 0 : full - (performance.now() - Number(el.dataset.t))
  const font = document.fonts.load('500 16px Outfit').catch(() => [])
  await Promise.all([wait(Math.max(0, left)), Promise.race([font, wait(1500)])])
  if (!quiet) { el.classList.add('ready'); await wait(380) }
  const sun = el.querySelector('.pl-scene')?.getBoundingClientRect()
  if (sun) el.style.setProperty('--pl-y', `${sun.top + sun.height * 0.6}px`)
  el.classList.add('out')
  document.documentElement.classList.remove('preloading')
  sessionStorage.setItem(SEEN, '1')
  window.dispatchEvent(new Event(INTRO_OUT))
  await wait(quiet ? 250 : 1100)
  el.remove()
}
