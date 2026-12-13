// On a phone the app moves like one that was installed: pages push and go back, sheets follow the finger, pages of a pager snap.
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { flushSync } from 'react-dom'
import { onSize, still } from './kit.tsx'
import { go as move } from './nav.ts'
import './native.css'

export type Dir = 'push' | 'back' | 'tab' | 'none'
const root = document.documentElement

/** Runs a change of screen with one of the moves in native.css. step: the page stays, what carries a view-transition-name travels. */
export function slide(dir: Dir | 'step', change: () => void | Promise<void>): void {
  if (dir === 'none' || document.hidden || !document.startViewTransition) { void change(); return }
  root.dataset.dir = dir
  const t = document.startViewTransition(() => { let wait: void | Promise<void> = undefined; flushSync(() => { wait = change() }); return wait })
  now = t
  t.ready.catch(() => {})
  void t.finished.catch(() => {}).then(() => { if (now === t) delete root.dataset.dir })      // a newer move keeps its own direction
}
let now: ViewTransition | undefined

/**
 * To another address. `back` takes the step in the history back when that is where we came from, so the phone's own back gesture never
 * finds the same page twice. That gesture itself arrives in nav.ts and changes the page at once: the phone has drawn its own move already.
 */
export function go(to: string, dir: Dir = 'push'): void {
  if (to === location.pathname) return
  slide(dir, () => {
    if (dir !== 'back' || history.state?.from !== to) { move(to); return }
    return new Promise<void>(ok => { addEventListener('popstate', () => setTimeout(ok), { once: true }); history.back() })
  })
}

let tick: HTMLLabelElement | undefined
/** A short tap in the hand: chosen, marked, closed. An iPhone has no vibrate, but there a switch that flips can be felt. */
export function buzz(ms = 10): void {
  if (navigator.vibrate) { navigator.vibrate(ms); return }
  if (!tick) { tick = document.createElement('label'); const i = Object.assign(document.createElement('input'), { type: 'checkbox' }); i.setAttribute('switch', ''); tick.append(i); document.head.append(tick) }
  tick.click()
}

/**
 * A sheet from below. It follows the finger from its handle, and from anywhere once its content is at the top, except on [data-hold]. While it is open the page behind it
 * is out of reach; Escape, the scrim and the phone's back gesture close it. own={false}: its address already has a step in the history.
 */
export function Sheet({ open, onClose, children, label, own = true }: { open: boolean; onClose: () => void; children: ReactNode; label: string; own?: boolean }) {
  const box = useRef<HTMLDialogElement>(null), panel = useRef<HTMLDivElement>(null), scrim = useRef<HTMLElement>(null), [shown, setShown] = useState(open)
  const close = useRef(onClose); close.current = onClose
  if (open && !shown) setShown(true)

  /** Puts the sheet `y` pixels below its place, in `ms`. 0: at once, as under a finger. */
  const put = useRef((y: number, ms = 0) => {
    const el = panel.current, back = scrim.current
    if (!el || !back) return
    const far = y / (el.offsetHeight || 1), calm = still()
    el.style.transition = ms ? calm ? 'opacity 160ms linear' : `transform ${ms}ms cubic-bezier(.32, .72, 0, 1)` : 'none'
    back.style.transition = ms ? `opacity ${calm ? 160 : ms}ms linear` : 'none'
    el.style.transform = calm ? '' : `translateY(${y}px)`
    el.style.opacity = calm ? String(1 - far) : ''
    back.style.opacity = String(Math.min(1, 1 - far) / 2)
  }).current

  useLayoutEffect(() => {
    const d = box.current, el = panel.current
    if (!d || !el || !shown) return
    if (open) {
      if (!d.open) { d.showModal(); put(el.offsetHeight); void el.offsetHeight }
      put(0, 380)
      return
    }
    if (!d.open) { setShown(false); return }
    const speed = thrown.current, at = new DOMMatrix(getComputedStyle(el).transform).m42, ms = speed > 0 ? Math.max(140, Math.min(300, (el.offsetHeight - at) / speed)) : 280      // a thrown sheet keeps its speed
    thrown.current = 0
    put(el.offsetHeight, ms)
    const late = setTimeout(() => { d.close(); setShown(false) }, still() ? 160 : ms)
    return () => clearTimeout(late)
  }, [open, shown, put])
  const thrown = useRef(0)

  // A step in the history, so that "back" closes the sheet and not the page.
  useEffect(() => {
    if (!open || !own) return
    const id = Date.now()
    history.pushState({ ...history.state, sheet: id }, '')
    const back = () => { if (history.state?.sheet !== id) close.current() }
    addEventListener('popstate', back)
    return () => { removeEventListener('popstate', back); if (history.state?.sheet === id) history.back() }
  }, [open, own])

  // The keyboard covers the foot of the sheet: its content ends above it.
  useEffect(() => {
    if (!open) return
    const v = window.visualViewport, fit = () => panel.current?.style.setProperty('--under', `${Math.max(0, Math.round(innerHeight - (v?.height ?? innerHeight) - (v?.offsetTop ?? 0)))}px`)
    fit()
    return onSize(fit)
  }, [open])

  useEffect(() => {
    const el = panel.current
    if (!el || !open) return
    let y0 = 0, x0 = 0, from = 0, mode: 'no' | 'wait' | 'drag' = 'no', scroller: HTMLElement | null = null, past: [number, number][] = [], id = -1
    /** Down with the content at its top: the sheet takes the finger. Anything else belongs to the content. */
    const decide = (x: number, y: number) => {
      if (mode !== 'wait' || Math.hypot(x - x0, y - y0) < 4) return
      mode = y > y0 && Math.abs(y - y0) > Math.abs(x - x0) && !(scroller && scroller.scrollTop > 0) ? 'drag' : 'no'
      if (mode === 'drag') { y0 = y; past = [] }
    }
    const down = (e: PointerEvent) => {
      const at = e.target as HTMLElement, grip = !!at.closest('.n-grip')
      if (mode === 'drag' || !e.isPrimary || (!grip && (e.pointerType === 'mouse' || at.closest('input, textarea, select, video, iframe, [data-hold], .pl-tap')))) return
      id = e.pointerId; x0 = e.clientX; y0 = e.clientY; past = []
      from = new DOMMatrix(getComputedStyle(el).transform).m42
      scroller = null
      for (let n: HTMLElement | null = at; n && n !== el.parentElement; n = n.parentElement) if (n.scrollHeight > n.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(n).overflowY)) { scroller = n; break }
      mode = grip || from > 1 ? 'drag' : 'wait'
      if (from > 1) put(from)                                        // it was on its way: the finger catches it where it is
      if (grip) el.setPointerCapture(id)
    }
    const drag = (e: PointerEvent) => {
      if (e.pointerId !== id || mode === 'no') return
      decide(e.clientX, e.clientY)
      if (mode !== 'drag') return
      const y = from + e.clientY - y0
      past.push([e.timeStamp, e.clientY]); if (past.length > 5) past.shift()
      put(y < 0 ? y * 0.35 : y)
    }
    const up = (e: PointerEvent) => {
      if (e.pointerId !== id) return
      const was = mode, first = past[0], last = past.at(-1)
      mode = 'no'; id = -1
      if (was !== 'drag') return
      const y = from + e.clientY - y0, speed = first && last && last[0] > first[0] && e.timeStamp - last[0] < 80 ? (last[1] - first[1]) / (last[0] - first[0]) : 0
      if (e.type === 'pointerup' && speed > -0.2 && (y > el.offsetHeight * 0.28 || speed > 0.5)) { thrown.current = Math.max(0, speed); close.current() }
      else put(0, 260)
    }
    const hold = (e: TouchEvent) => { const t = e.touches[0]; if (t && mode === 'wait') decide(t.clientX, t.clientY); if (mode === 'drag' && e.cancelable) e.preventDefault() }      // or the browser would scroll and take the finger away
    el.addEventListener('pointerdown', down); el.addEventListener('pointermove', drag); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up)
    el.addEventListener('touchmove', hold, { passive: false })
    return () => { el.removeEventListener('pointerdown', down); el.removeEventListener('pointermove', drag); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up); el.removeEventListener('touchmove', hold) }
  }, [open, shown, put])

  if (!shown) return null
  return (
    <dialog ref={box} className="n-sheet" aria-label={label} onCancel={e => { e.preventDefault(); close.current() }}>
      <i ref={scrim} className="n-scrim" aria-hidden="true" onClick={() => close.current()} />
      <div ref={panel} className="n-panel">
        <button type="button" className="n-grip" aria-label={label} tabIndex={-1} onKeyDown={e => { if (e.key === 'Enter') close.current() }}><i /></button>
        <div className="n-in">{children}</div>
      </div>
    </dialog>
  )
}

/** Pages side by side that follow the finger and snap. Only the page in front and its two neighbours are drawn. */
export function Pager({ index, count, onIndex, render, label }: { index: number; count: number; onIndex: (i: number) => void; render: (i: number) => ReactNode; label: string }) {
  const box = useRef<HTMLDivElement>(null), tell = useRef(onIndex), at = useRef(index)
  tell.current = onIndex
  useLayoutEffect(() => {
    const el = box.current!, far = index * el.clientWidth - el.scrollLeft
    at.current = index
    if (Math.abs(far) > 1) el.scrollTo({ left: index * el.clientWidth, behavior: still() || Math.abs(far) > el.clientWidth * 1.5 || !el.dataset.up ? 'instant' : 'smooth' })
    el.dataset.up = ''
  }, [index])
  useEffect(() => {
    const el = box.current!
    let late: ReturnType<typeof setTimeout>, wide = el.clientWidth
    const rest = () => { const i = Math.round(el.scrollLeft / (el.clientWidth || 1)); if (i !== at.current && el.clientWidth) { at.current = i; tell.current(i) } }
    const roll = () => { clearTimeout(late); late = setTimeout(rest, 120) }, ends = 'onscrollend' in window
    el.addEventListener(ends ? 'scrollend' : 'scroll', ends ? rest : roll, { passive: true })
    const size = new ResizeObserver(() => { if (el.clientWidth !== wide) { wide = el.clientWidth; el.scrollTo({ left: at.current * wide, behavior: 'instant' }) } })      // the phone was turned: the same page
    size.observe(el)
    return () => { clearTimeout(late); size.disconnect(); el.removeEventListener('scrollend', rest); el.removeEventListener('scroll', roll) }
  }, [])
  return (
    <div ref={box} className="n-pager" role="group" aria-label={label} tabIndex={-1}>
      {Array.from({ length: count }, (_, i) => <div key={i} className="n-page" inert={i !== index}>{Math.abs(i - index) < 2 && render(i)}</div>)}
    </div>
  )
}
