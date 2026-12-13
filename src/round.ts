// What the stage shows by itself when nobody is at the keys: which screens, in which order, for how long. Pure, so it can be checked without a browser.
import type { Market, Snapshot } from '../shared/game.ts'

/** One place of the stage. q: a question and one of its views. page: a page of the menu. */
export type Spot = { at: 'decide' } | { at: 'board' } | { at: 'q'; id: string; view: 'result' | 'why' | 'who' | 'own' | 'next' } | { at: 'page'; id: string }
/** other: the reading of a screen that has several. reveal: a question has just closed and its winner is on screen already. */
export type Shot = { kind: 'scene'; spot: Spot; other: number } | { kind: 'code' | 'night' | 'reveal' }
export const HOLD: Record<Shot['kind'], number> = { scene: 12_000, reveal: 12_000, code: 10_000, night: 20_500 }

/** What this room has to show. board: how many charts the company has for the whole room, own: how many for one question, code: may this screen show the code. */
export interface Has { decide: boolean; board: number; own: (m: Market) => number; why: (m: Market) => boolean; who: (m: Market) => boolean; code: boolean }

/** One round: what there is to decide, then question by question, with the company's board in between. Nothing without data gets a turn; only a room where everything is closed goes through its closed questions. */
export function shots(s: Snapshot, has: Has): Shot[] {
  const open = s.markets.filter(m => m.status === 'open'), all = (open.length ? open : s.markets), voted = all.filter(m => m.history.length), list = voted.length ? voted : all, out: Shot[] = []
  let n = 0, board = 0
  const add = (spot: Spot, other = 0) => { out.push({ kind: 'scene', spot, other }); if (++n % 6 === 0 && has.code) out.push({ kind: 'code' }) }
  if (has.decide) add({ at: 'decide' })
  list.forEach((m, i) => {
    const q = (view: 'result' | 'why' | 'who' | 'own', other?: number) => add({ at: 'q', id: m.id, view }, other), own = has.own(m)
    q('result')
    if (has.why(m)) q('why')
    if (has.who(m)) q('who')
    if (own) q('own', i % own)
    if (has.board && (i % 3 === 1 || list.length < 2)) add({ at: 'board' }, board++ % has.board)
  })
  if (has.code && n < 6) out.push({ kind: 'code' })
  if (voted.length) out.push({ kind: 'night' })
  return out
}

const lead = (m: Market) => m.outcomes.reduce((a, o) => (o.p > a.p ? o : a)).id
/** The question the room has just turned to: somebody else leads it, or five votes came in within ten seconds. */
export function turned(old: Snapshot, s: Snapshot): Market | undefined {
  return old.round !== s.round ? undefined : s.markets.find(m => {
    const was = old.markets.find(x => x.id === m.id), last = m.history.at(-1)?.[0] ?? 0
    if (m.status !== 'open' || !was?.history.length || was.history.at(-1)![0] === last) return false
    return lead(was) !== lead(m) || m.history.filter(h => last - h[0] < 10_000).length >= 5
  })
}
