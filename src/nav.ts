import { useSyncExternalStore } from 'react'

const tell = new Set<() => void>()
let here = location.pathname
/** The address we were on before this one, or empty after a fresh load. */
export let cameFrom = ''
const moved = () => { if (here !== location.pathname) { cameFrom = here; here = location.pathname } tell.forEach(f => f()) }
addEventListener('popstate', moved)

/** Moves to another address without a reload, so transitions can carry over. */
export function go(path: string, replace = false) {
  // An open sheet has a step of its own in the history: the next page takes its place, so "back" never stops at a closed sheet.
  const sheet = !!history.state?.sheet
  history[replace || sheet ? 'replaceState' : 'pushState']({ from: replace ? history.state?.from : sheet ? history.state.from : location.pathname }, '', path)
  moved()
  scrollTo(0, 0)
}
export const usePath = () => useSyncExternalStore(f => { tell.add(f); return () => { tell.delete(f) } }, () => location.pathname)

/** The PIN this tab was unlocked with, or empty. Storage can be blocked: then it lasts until the next reload. */
let held = ''
export const pin = {
  get: () => { try { return sessionStorage.getItem('app:pin') ?? held } catch { return held } },
  set: (v: string) => { held = v; try { if (v) sessionStorage.setItem('app:pin', v); else sessionStorage.removeItem('app:pin') } catch { /* memory only */ } },
}
