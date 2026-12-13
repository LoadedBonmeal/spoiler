import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import type { Snapshot } from '../shared/game.ts'
import { dissolve } from './kit.tsx'
import { HOLD, shots, turned, type Has, type Shot } from './round.ts'

const IDLE = 45_000
/** Somebody is in the middle of something: a dialog, the assistant, a field, the code, or a piece that plays. */
const busy = () => !!document.querySelector('dialog[open], .codeshow, .night, .reveal, .s-light, .px-light') || !!document.documentElement.dataset.ai || !!document.activeElement?.matches('input, textarea, select, [contenteditable]')

/**
 * The stage directs itself after 45 seconds without a key or a pointer, or at once with the button or the key A. It never touches the address:
 * the first input ends it, so everybody is back exactly where they were, and does nothing else.
 * rest: this screen must not move by itself now (a phone, a page with a form, an open assistant).
 */
export function useAuto(snap: Snapshot | null, rest: boolean, has: Has) {
  const [now, set] = useState<{ n: number; shot: Shot } | null>(null)
  const feed = useRef(snap), on = useRef(now), cut = useRef(0), before = useRef(snap), can = useRef({ has, rest })
  feed.current = snap; on.current = now; can.current = { has, rest }
  const turn = useCallback((n: number, shot?: Shot) => {
    const all = feed.current ? shots(feed.current, can.current.has) : [], from = on.current      // a key in the meantime has the last word
    if (all.length) dissolve(() => { if (on.current === from && !can.current.rest) set({ n, shot: shot ?? all[n % all.length] }) })
  }, [])
  const stop = useCallback(() => { on.current = null; set(null) }, [])

  useEffect(() => {
    let last = Date.now(), x = -1, y = -1, woke = 0
    const input = (e: Event) => {
      if (e instanceof PointerEvent && e.type === 'pointermove') {       // a page that changes under a resting mouse reports moves too
        const far = Math.hypot(e.clientX - x, e.clientY - y) > 3, first = x < 0
        if (!far) return
        x = e.clientX; y = e.clientY
        if (first) return
      }
      last = Date.now()
      if (!on.current || (e.target as Element).closest?.('[data-play]')) return      // its own button stops it by itself
      woke = last
      flushSync(stop)
      if (e instanceof KeyboardEvent) { e.preventDefault(); e.stopImmediatePropagation() }
    }
    // What was under the finger when it came down is gone: that tap has only ended the show.
    const tap = (e: Event) => { if (Date.now() - woke < 600) { e.preventDefault(); e.stopImmediatePropagation() } }
    const kinds = ['keydown', 'pointerdown', 'pointermove', 'wheel'] as const
    kinds.forEach(k => addEventListener(k, input, { capture: true, passive: k !== 'keydown' }))
    addEventListener('click', tap, true)
    const id = setInterval(() => { if (can.current.rest || busy()) last = Date.now(); else if (!on.current && !document.hidden && Date.now() - last > IDLE) turn(0) }, 1000)
    return () => { clearInterval(id); kinds.forEach(k => removeEventListener(k, input, { capture: true })); removeEventListener('click', tap, true) }
  }, [turn, stop])
  useEffect(() => { if (rest) stop() }, [rest, stop])

  useLayoutEffect(() => {
    if (!now) return
    const id = setTimeout(() => turn(now.n + 1), HOLD[now.shot.kind])
    return () => clearTimeout(id)
  }, [now, turn])

  // The room cuts in.
  useEffect(() => {
    const old = before.current
    before.current = snap
    if (!snap || !old || !on.current) return
    const { n, shot } = on.current, m = Date.now() - cut.current < 5000 ? undefined : turned(old, snap)       // two close races must not make it flicker
    if (snap.markets.some(m => m.status === 'resolved' && old.markets.find(x => x.id === m.id)?.status === 'open')) set({ n, shot: { kind: 'reveal' } })
    else if (m && shot.kind !== 'reveal' && !(shot.kind === 'scene' && shot.spot.at === 'q' && shot.spot.id === m.id && shot.spot.view === 'result')) { cut.current = Date.now(); turn(n, { kind: 'scene', spot: { at: 'q', id: m.id, view: 'result' }, other: 0 }) }
  }, [snap, turn])

  return { shot: now?.shot ?? null, turn: now, toggle: () => { if (on.current) dissolve(stop); else turn(0) } }
}
