import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { drawable } from '../shared/figures.ts'
import type { Market, Snapshot } from '../shared/game.ts'
import type { Scene } from './ask.tsx'
import { dissolve } from './kit.tsx'
import { aboutOf, scenesOf } from './scenes.tsx'

/** One thing the wall shows while nobody is at the keys. reveal: a question has just closed and the wall is already showing it. */
export type Shot = { kind: 'scene'; at: number; scene: Scene } | { kind: 'code' | 'night' | 'reveal' }
const IDLE = 45_000, HOLD = { scene: 12_000, reveal: 12_000, code: 10_000, night: 20_500 }

/** The loop for this room as it is now. Nothing without data gets a turn; only a room where everything is closed goes through its closed questions. */
export function shots(s: Snapshot, code: boolean): Shot[] {
  const open = s.markets.filter(m => m.status === 'open'), out: Shot[] = []
  // After its own scenes a question passes on to one about the whole room, each time the next one.
  const rooms = (['next', 'spread', 'ears'] as const).filter(x => x === 'next' ? s.kpi.calls > 0 : drawable(aboutOf(x, s.markets[0], false)!, s))
  let n = 0
  const add = (at: number, scene: Scene) => { out.push({ kind: 'scene', at, scene }); if (++n % 5 === 0 && code) out.push({ kind: 'code' }) }
  for (const [i, m] of (open.length ? open : s.markets).entries()) {
    const at = s.markets.indexOf(m)
    for (const scene of scenesOf(m, s)) if (scene === 'result' || ['why', 'who', 'trust'].includes(scene) && drawable(aboutOf(scene, m, false)!, s)) add(at, scene)
    if (rooms.length) add(at, rooms[i % rooms.length])
  }
  return [...out, { kind: 'night' }]
}

const lead = (m: Market) => m.outcomes.reduce((a, o) => (o.p > a.p ? o : a)).id
/** The question the room has just turned to: somebody else leads it, or five calls came in within ten seconds. Its place, or -1. */
export function turned(old: Snapshot, s: Snapshot): number {
  return old.round !== s.round ? -1 : s.markets.findIndex(m => {
    const was = old.markets.find(x => x.id === m.id), last = m.history.at(-1)?.[0] ?? 0
    if (m.status !== 'open' || !was?.history.length || was.history.at(-1)![0] === last) return false
    return lead(was) !== lead(m) || m.history.filter(h => last - h[0] < 10_000).length >= 5
  })
}

/**
 * A wall that directs itself after 45 seconds without a key or a pointer. `play` shows a shot, `home` goes back to where the host was.
 * The first input ends it and is then handled as always: pressing 2 goes to question 2.
 * code: this screen may show the code of the room.
 */
export function useAuto(snap: Snapshot | null, wide: boolean, code: boolean, play: (s: Shot) => void, home: () => void) {
  const [now, set] = useState<{ n: number; shot: Shot } | null>(null)
  const feed = useRef(snap), on = useRef(now), off = useRef(false), cut = useRef(0), woke = useRef<Event | null>(null), act = useRef({ code, play, home })
  const before = useRef(snap)
  feed.current = snap; on.current = now; act.current = { code, play, home }
  const turn = useCallback((n: number, shot?: Shot) => {
    const all = feed.current && shots(feed.current, act.current.code)
    const from = on.current                                        // a key in the meantime has the last word
    if (all) dissolve(() => { if (on.current === from) set({ n, shot: shot ?? all[n % all.length] }) })
  }, [])
  const stop = useCallback(() => { if (on.current) { on.current = null; set(null); act.current.home() } }, [])

  useEffect(() => {
    let last = Date.now(), x = -1, y = -1
    const input = (e: Event) => {
      if (e instanceof PointerEvent && e.type === 'pointermove') {       // a page that changes under a resting mouse reports moves too
        const far = Math.hypot(e.clientX - x, e.clientY - y) > 3, first = x < 0
        if (!far) return
        x = e.clientX; y = e.clientY
        if (first) return
      }
      last = Date.now()
      if (!on.current) return
      woke.current = e
      // At once, so that the same key finds the host's own screen. Only / waits: the chat would be busy listening anew while its key passes.
      if ((e as KeyboardEvent).key === '/') setTimeout(stop); else flushSync(stop)
    }
    const kinds = ['keydown', 'pointerdown', 'pointermove', 'wheel'] as const
    kinds.forEach(k => addEventListener(k, input, { capture: true, passive: true }))
    // A dialog, the chat, a code or a name that the host put up stays up.
    const busy = () => !!document.querySelector('dialog[open], .codeshow, .night') || !!document.documentElement.dataset.ask || !!document.activeElement?.matches('input, textarea, select')
    const id = setInterval(() => { if (busy()) last = Date.now(); else if (wide && !off.current && !on.current && !document.hidden && Date.now() - last > IDLE) turn(0) }, 1000)
    return () => { clearInterval(id); kinds.forEach(k => removeEventListener(k, input, { capture: true })) }
  }, [wide, turn, stop])
  useEffect(() => { if (!wide) stop() }, [wide, stop])

  // Before the paint, so the question before never flashes up under a code that goes away.
  useLayoutEffect(() => {
    if (!now) return
    act.current.play(now.shot)
    const id = setTimeout(() => turn(now.n + 1), HOLD[now.shot.kind])
    return () => clearTimeout(id)
  }, [now, turn])
  // The composer reads this and keeps its question while the wall moves.
  useEffect(() => { if (now) { document.documentElement.dataset.auto = 'on'; return () => { delete document.documentElement.dataset.auto } } }, [!now])   // eslint-disable-line

  // The room cuts in.
  useEffect(() => {
    const old = before.current
    before.current = snap
    if (!snap || !old || !on.current) return
    const { n, shot } = on.current, at = Date.now() - cut.current < 5000 ? -1 : turned(old, snap)       // two close races must not make it flicker
    if (snap.markets.some(m => m.status === 'resolved' && old.markets.find(x => x.id === m.id)?.status === 'open')) turn(n, { kind: 'reveal' })
    else if (at >= 0 && shot.kind !== 'reveal' && !(shot.kind === 'scene' && shot.at === at && shot.scene === 'result')) { cut.current = Date.now(); turn(n, { kind: 'scene', at, scene: 'result' }) }
  }, [snap, turn])

  /** Key A. The key has already ended a running show, so it only has to stay off. */
  const toggle = (e: KeyboardEvent) => { off.current = woke.current === e; if (!off.current && wide) turn(0) }
  return { shot: now?.shot ?? null, toggle }
}
