import { useLayoutEffect, useRef, type RefObject } from 'react'
import { flushSync } from 'react-dom'
import './motion.css'

// The moves CSS cannot do alone. Every one of them does its job at once when motion is off, and nothing waits for a move to end.

const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches || document.hidden

/** Starts the entrance of an element with one of the m- classes the first time it is on screen, and again whenever `key` changes. key null: not now, stand there finished. */
export function useIn<T extends Element>(key: string | number | null = 0): RefObject<T | null> {
  const ref = useRef<T>(null)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el || key === null) return
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return
      io.disconnect()
      el.setAttribute('data-in', '')
    })
    el.removeAttribute('data-in')
    void el.getBoundingClientRect()      // without a layout in between the same animation would not start again
    io.observe(el)
    return () => io.disconnect()
  }, [key])
  return ref
}

/**
 * The same picture on the next screen: it travels from `from` to whatever `to` finds once `change` has been drawn.
 * Both must show the same thing. Without a pair, or without the browser's help, the screen simply changes.
 */
export function travel(from: HTMLElement | null | undefined, change: () => void, to: () => HTMLElement | null | undefined): void {
  if (!from || calm() || !document.startViewTransition) { change(); return }
  const root = document.documentElement
  from.style.viewTransitionName = 'pic'; root.dataset.dir = 'pic'
  let end: HTMLElement | null | undefined
  const move = document.startViewTransition(() => {
    flushSync(change)
    from.style.viewTransitionName = ''
    end = to()
    if (end) end.style.viewTransitionName = 'pic'
  })
  move.ready.catch(() => {})
  void move.finished.catch(() => {}).then(() => { if (end) end.style.viewTransitionName = ''; if (root.dataset.dir === 'pic') delete root.dataset.dir })
}

/** The next screen comes down over this one in steps, like paper out of a printer. */
export function print(change: () => void): void {
  if (calm() || !document.startViewTransition) { flushSync(change); return }
  const root = document.documentElement
  root.dataset.dir = 'print'
  const move = document.startViewTransition(() => flushSync(change))
  move.ready.catch(() => {})
  void move.finished.catch(() => {}).then(() => { if (root.dataset.dir === 'print') delete root.dataset.dir })
}

/** Runs a change that puts children of `box` in other places, and lets each slide from its old place to the new one. */
export function flip(box: HTMLElement, change: () => void): void {
  const was = new Map([...box.children].map(x => [x, x.getBoundingClientRect()]))
  flushSync(change)
  if (calm()) return
  for (const x of box.children) {
    const a = was.get(x), b = x.getBoundingClientRect()
    if (a && (a.left !== b.left || a.top !== b.top)) x.animate([{ transform: `translate(${a.left - b.left}px, ${a.top - b.top}px)` }, { transform: 'none' }], { duration: 240, easing: 'cubic-bezier(.77, 0, .175, 1)' })
  }
}

/** "+20" rises out of `from` and flies into `to`, which blinks when it lands. */
export function fly(text: string, from: Element | null | undefined, to: Element | null | undefined): void {
  if (!from || !to || calm()) return
  const a = from.getBoundingClientRect(), b = to.getBoundingClientRect()
  const el = document.body.appendChild(Object.assign(document.createElement('span'), { className: 'm-fly', textContent: text, ariaHidden: 'true' }))
  const at = (r: DOMRect) => [r.left + r.width / 2 - el.offsetWidth / 2, r.top + r.height / 2 - el.offsetHeight / 2], [x, y] = at(a), [u, v] = at(b)
  el.animate([
    { transform: `translate(${x}px, ${y}px)`, opacity: 0 }, { transform: `translate(${x}px, ${y - 16}px)`, opacity: 1, offset: 0.25, easing: 'cubic-bezier(.77, 0, .175, 1)' },
    { transform: `translate(${u}px, ${v}px) scale(.7)`, opacity: 1, offset: 0.95 }, { transform: `translate(${u}px, ${v}px) scale(.7)`, opacity: 0 },
  ], { duration: 620 }).finished.catch(() => {}).then(() => { el.remove(); to.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 120, iterations: 2, easing: 'steps(2)' }) })
}

/** A picture under the finger leans towards it: --x and --y from -1 to 1 on the element, for CSS to use. Only where a mouse hovers. */
export function lean(el: HTMLElement): () => void {
  if (calm() || !matchMedia('(hover: hover) and (pointer: fine)').matches) return () => {}
  const move = (e: PointerEvent) => { const r = el.getBoundingClientRect(); el.style.setProperty('--x', String(((e.clientX - r.left) / r.width) * 2 - 1)); el.style.setProperty('--y', String(((e.clientY - r.top) / r.height) * 2 - 1)) }
  const out = () => { el.style.removeProperty('--x'); el.style.removeProperty('--y') }
  el.addEventListener('pointermove', move); el.addEventListener('pointerleave', out)
  return () => { el.removeEventListener('pointermove', move); el.removeEventListener('pointerleave', out); out() }
}
