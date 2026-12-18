/* eslint-disable react-refresh/only-export-components */
import { useEffect, useLayoutEffect, useRef, type CSSProperties, type RefObject } from 'react'

export const still = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

export const INTRO_OUT = 'heliora:intro-out'
/** Runs `fn` once the preloader or opening mark has started to clear, or right away if it isn't showing. */
export function afterIntro(fn: () => void): () => void {
  if (!document.querySelector('.hx-intro:not(.out), #preload:not(.out)')) { fn(); return () => {} }
  window.addEventListener(INTRO_OUT, fn, { once: true })
  return () => window.removeEventListener(INTRO_OUT, fn)
}

/**
 * Holds every entrance animation inside a target until it scrolls into view.
 * The CSS pauses animations under targets without `data-in`; this adds it.
 */
export function useReveal(root: RefObject<HTMLElement | null>, selector: string) {
  useEffect(() => {
    const el = root.current
    if (!el) return
    let io: IntersectionObserver | undefined
    const stop = afterIntro(() => {
      io = new IntersectionObserver((es) => es.forEach((e) => {
        if (!e.isIntersecting) return
        ;(e.target as HTMLElement).dataset.in = ''
        io?.unobserve(e.target)
      }), { rootMargin: '0px 0px -8% 0px' })
      el.querySelectorAll(selector).forEach((t) => io?.observe(t))
    })
    return () => { stop(); io?.disconnect() }
  }, [root, selector])
}

/** Rows glide to their new place when a list is sorted or filtered. Children need `data-flip`. */
export function useFlip(root: RefObject<HTMLElement | null>, order: string) {
  const last = useRef<Map<string, number> | null>(null)
  useLayoutEffect(() => {
    const el = root.current
    if (!el) { last.current = null; return }
    const next = new Map<string, number>()
    el.querySelectorAll<HTMLElement>('[data-flip]').forEach((row) => {
      const id = row.dataset.flip!, y = row.offsetTop
      next.set(id, y)
      if (!last.current || still()) return
      const from = last.current.get(id)
      const opts = { duration: 620, easing: 'cubic-bezier(.22,1,.36,1)' }
      if (from === undefined) row.animate([{ opacity: 0, transform: 'translateY(14px)' }, { opacity: 1, transform: 'none' }], opts)
      else if (from !== y) row.animate([{ transform: `translateY(${from - y}px)` }, { transform: 'none' }], opts)
    })
    last.current = next
  }, [root, order])
}

/** Ref for a control that leans towards the pointer. */
export function magnet(el: HTMLElement | null) {
  if (!el || still() || !window.matchMedia('(hover: hover)').matches) return
  const pull = 0.22
  const move = (e: PointerEvent) => {
    const r = el.getBoundingClientRect()
    el.style.translate = `${(e.clientX - r.left - r.width / 2) * pull}px ${(e.clientY - r.top - r.height / 2) * pull}px`
  }
  const leave = () => { el.style.translate = '' }
  el.addEventListener('pointermove', move)
  el.addEventListener('pointerleave', leave)
  return () => { el.removeEventListener('pointermove', move); el.removeEventListener('pointerleave', leave) }
}

/** Text that rises letter by letter out of its own baseline. */
export function Rise({ text }: { text: string }) {
  const words = text.split(' ')
  const before = words.map((_, i) => words.slice(0, i).join('').length)
  return (
    <>
      <span className="sr">{text}</span>
      <span aria-hidden="true">
        {words.map((w, wi) => (
          <span key={wi}>
            <span className="mo-word">
              {[...w].map((c, ci) => <span key={ci} className="mo-char" style={{ '--c': before[wi] + ci } as CSSProperties}>{c}</span>)}
            </span>{wi < words.length - 1 && ' '}
          </span>
        ))}
      </span>
    </>
  )
}

const DIGITS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]
/** A number on rolling digit wheels, like a utility meter. */
export function Meter({ value, fast }: { value: string; fast?: boolean }) {
  return (
    <span className={fast ? 'mo-meter fast' : 'mo-meter'}>
      <span className="sr">{value}</span>
      {[...value].map((c, i) => (
        // Keyed from the right, so the units wheel stays the units wheel when a digit is added.
        <span key={value.length - i} className={/\d/.test(c) ? 'mo-digit' : 'mo-sep'} aria-hidden="true">
          {/\d/.test(c) ? <span className="mo-wheel" style={{ transform: `translateY(${-Number(c) * 10}%)` }}>{DIGITS.map((d) => <span key={d}>{d}</span>)}</span> : c}
        </span>
      ))}
    </span>
  )
}
