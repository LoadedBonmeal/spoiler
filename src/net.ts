import { useCallback, useEffect, useRef, useState } from 'react'
import type { Me, Snapshot } from '../shared/game.ts'

/** crypto.randomUUID is missing on plain http, which the laptop fallback uses. */
export function uuid(): string {
  const b = crypto.getRandomValues(new Uint8Array(16))
  b[6] = (b[6] & 0x0f) | 0x40
  b[8] = (b[8] & 0x3f) | 0x80
  const h = [...b].map(x => x.toString(16).padStart(2, '0')).join('')
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`
}

/** Storage can be blocked (private mode); the game still works until the tab closes. */
const box = (at: () => Storage) => ({
  get(k: string) { try { return at().getItem(k) } catch { return null } },
  set(k: string, v: string) { try { at().setItem(k, v) } catch { /* memory only */ } },
  del(k: string) { try { at().removeItem(k) } catch { /* nothing to clear */ } },
})
export const store = box(() => localStorage)
const tab = box(() => sessionStorage)

export class ApiError extends Error { sitekey?: string }

export async function api<T>(path: string, body?: object, headers: Record<string, string> = {}, wait = 10_000): Promise<T> {
  let res: Response
  try {
    res = await fetch(`/api/${path}`, {
      method: body ? 'POST' : 'GET',
      headers: { 'content-type': 'application/json', ...headers },
      body: body && JSON.stringify(body),
      signal: AbortSignal.timeout(wait),
    })
  } catch { throw new ApiError('NET') }
  const out = await res.json().catch(() => null)
  if (!out) throw new ApiError('NET')        // cut off half way, even after a 200
  if (!res.ok) throw Object.assign(new ApiError(out.error ?? 'OOPS'), { sitekey: out.sitekey })
  return out as T
}

interface Turnstile { render(el: HTMLElement, o: object): string; remove(id: string): void }

let guard: Promise<void> | null = null
/** Loads the bot check once. A new fan's page asks for it early, so it is there when the server wants it. */
const loadGuard = () => (guard ??= new Promise<void>((ok, no) => {
  const s = document.createElement('script')
  s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
  s.onload = () => ok()
  s.onerror = () => { s.remove(); guard = null; no(new ApiError('NET')) }
  document.head.append(s)
}))

/** Runs the invisible bot check and returns its one-use token. Shows a box only if it must. */
async function human(sitekey: string): Promise<string> {
  await loadGuard()
  const w = window as unknown as { turnstile?: Turnstile }
  const box = document.body.appendChild(Object.assign(document.createElement('div'), { id: 'human' }))
  let id = ''
  try {
    return await new Promise<string>((ok, no) => {
      const fail = () => no(new ApiError('BOT'))
      setTimeout(fail, 60_000)
      id = w.turnstile!.render(box, { sitekey, action: 'join', appearance: 'interaction-only', theme: 'dark', callback: ok, 'error-callback': fail, 'timeout-callback': fail })
    })
  } finally { if (id) w.turnstile!.remove(id); box.remove() }
}

/**
 * Live connections through Pages made every call about five times slower with 100
 * phones open, so on the public address they go straight to the Worker. The page's
 * own address is the second choice, and the only one on a laptop.
 */
const liveAt = (tries: number) =>
  location.hostname.endsWith('.pages.dev') && tries % 2 === 0 ? 'wss://dauspoiler.cristianscurtu2008.workers.dev' : location.origin.replace('http', 'ws')

/** Live view over one socket. Reconnects with backoff and spots dead connections. */
export function useLive(arena: string, view: 'fan' | 'stage') {
  const [snap, setSnap] = useState<Snapshot | null>(null)
  const [online, setOnline] = useState(true)
  const [missing, setMissing] = useState(false)
  useEffect(() => {
    let ws: WebSocket, tries = 0, seen = Date.now(), stop = false
    let again: ReturnType<typeof setTimeout>
    const open = () => {
      ws = new WebSocket(`${liveAt(tries)}/api/${arena}/live?view=${view}`)
      ws.onmessage = e => {
        seen = Date.now()
        if (e.data === 'pong') return
        const s = JSON.parse(e.data)
        if (s.error) { setMissing(true); return }
        tries = 0
        setMissing(false); setOnline(true); setSnap(s)
      }
      ws.onclose = () => {
        if (stop) return
        setOnline(false)
        again = setTimeout(open, Math.min(8000, 400 * 2 ** tries++) * (0.7 + Math.random() * 0.6))
      }
    }
    const beat = setInterval(() => {
      if (ws.readyState !== WebSocket.OPEN) return
      if (Date.now() - seen > 25_000) ws.close()
      else ws.send('ping')
    }, 10_000)
    const wake = () => {
      if (document.visibilityState === 'visible' && ws.readyState === WebSocket.CLOSED) { clearTimeout(again); tries = 0; open() }
    }
    document.addEventListener('visibilitychange', wake)
    open()
    return () => { stop = true; clearInterval(beat); clearTimeout(again); document.removeEventListener('visibilitychange', wake); ws.close() }
  }, [arena, view])
  return { snap, online, missing }
}

export interface Code { code: string; left: number }
/** The code to show now and when it runs out. 'locked': only the host may see it. Null: none yet, or the last one is dead. */
export type Shown = { code: string; until: number } | 'locked' | null

/** Keeps a fresh code on screen. `ask` must be stable; a new `ask` starts over. */
export function useCode(ask: () => Promise<Code>): Shown {
  const [now, set] = useState<Shown>(null)
  useEffect(() => {
    let stop = false, busy = false
    let next: ReturnType<typeof setTimeout>, dead: ReturnType<typeof setTimeout>
    const load = async () => {
      clearTimeout(next)
      if (busy || document.hidden) return       // nobody is looking: asks again when somebody does
      busy = true
      try {
        const c = await ask()
        if (stop) return
        clearTimeout(dead)
        dead = setTimeout(() => set(null), c.left + 15_000)     // the server takes a code for one more turn
        set({ code: c.code, until: Date.now() + c.left })
        next = setTimeout(load, c.left + 50)
      } catch (e) {
        if (stop) return
        if ((e as Error).message === 'BAD_PIN') set('locked')
        else next = setTimeout(load, 2000)
      } finally { busy = false }
    }
    set(null)
    void load()
    document.addEventListener('visibilitychange', load)
    return () => { stop = true; clearTimeout(next); clearTimeout(dead); document.removeEventListener('visibilitychange', load) }
  }, [ask])
  return now
}

/** Why a phone is not let in. */
export type Refusal = 'CODE_OLD' | 'CODE_USED' | 'NEED_CODE'
/** A code in the address is worth nothing to whoever copies it later. */
const tidy = () => { if (/[?&]k=/.test(location.search)) history.replaceState(history.state, '', location.pathname) }

// One join per page load, even when React mounts twice.
const joins: Record<string, Promise<Me>> = {}

export function useFan(arena: string) {
  const key = `fan:${arena}`
  const [me, setMe] = useState<Me | null>(null)
  const [state, setState] = useState<'loading' | 'ready' | 'reset' | 'error' | 'full' | 'missing' | 'bot' | Refusal>('loading')
  const id = useRef<string | null>(store.get(key))
  const fresh = useRef<string | null>(null)
  const pass = `ticket:${arena}`, ticket = useRef(tab.get(pass))

  const keep = useCallback((m: Me) => {
    id.current = m.id
    store.set(key, m.id)
    fresh.current = null
    store.del(`${key}:new`)
    setMe(m); setState('ready')
    return m
  }, [key])

  /** True when the room was reset and this fan no longer exists. */
  const gone = useCallback((e: unknown) => {
    if ((e as Error).message !== 'NO_FAN') return false
    store.del(key); id.current = null; setState('reset')
    return true
  }, [key])

  const refresh = useCallback(async () => {
    if (!id.current) return
    try { keep(await api<Me>(`${arena}/me`, undefined, { authorization: `Bearer ${id.current}` })) }
    catch (e) { if (!gone(e)) setState(s => (s === 'loading' ? 'error' : s)) }
  }, [arena, keep, gone])

  const join = useCallback(async () => {
    setState('loading')
    // Saved before asking, so trying again after a lost answer finds the same fan.
    fresh.current ??= store.get(`${key}:new`) ?? uuid()
    store.set(`${key}:new`, fresh.current)
    const hold = (x: string | null) => { ticket.current = x; if (x) tab.set(pass, x); else tab.del(pass) }
    const ask = (token?: string) => api<Me>(`${arena}/join`, { id: fresh.current, ticket: ticket.current ?? undefined, token })
    const enter = async () => {
      // The code lives for seconds, the ticket for half an hour: long enough for the bot check.
      const code = new URLSearchParams(location.search).get('k')
      if (location.hostname.endsWith('.pages.dev')) loadGuard().catch(() => {})
      if (code) { hold((await api<{ ticket: string }>(`${arena}/claim`, { code, id: fresh.current })).ticket); tidy() }
      try { return await ask() }
      catch (e) {
        const { message, sitekey } = e as ApiError
        if (message !== 'BOT' || !sitekey) throw e
        return ask(await human(sitekey))
      }
    }
    try { keep(await (joins[arena] ??= enter())); hold(null) }
    catch (e) {
      const code = (e as Error).message
      if (code === 'CODE_OLD' || code === 'CODE_USED' || code === 'NEED_CODE') { hold(null); tidy(); setState(code) }
      else setState(code === 'FULL' ? 'full' : code === 'NO_ARENA' ? 'missing' : code === 'BOT' ? 'bot' : 'error')
    } finally { delete joins[arena] }
  }, [arena, keep, key, pass])

  // A phone that is already in keeps its fan and does not use up the code it opened.
  const start = useCallback(async () => {
    if (!id.current) return join()
    await refresh()
    if (id.current) tidy()
    else if (/[?&]k=/.test(location.search)) await join()     // the room was reset and this is a new code
  }, [refresh, join])
  useEffect(() => { void start() }, [start])

  const act = useCallback(async (action: string, body: object) => {
    try { return keep(await api<Me>(`${arena}/${action}`, body, { authorization: `Bearer ${id.current}` })) }
    catch (e) { gone(e); throw e }
  }, [arena, keep, gone])

  return { me, state, refresh, start, act }
}
