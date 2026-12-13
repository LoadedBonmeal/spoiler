import type { Act, Flag, Kind, Media, Results, Reward, Seg } from './pulse.ts'

// Shared by the Worker and the browser: the server sets prices with these
// formulas and the phone previews them with the same code.

export const NAME = 'SPOILER'

/** Rooms with a partner's logo on the door. The slug is also the address. */
export const PARTNERS = ['beachplease', 'global', 'nibiru', 'vidra', 'wbt'] as const
export type Partner = (typeof PARTNERS)[number]

export type Lang = 'en' | 'ro'
export type Text = Record<Lang, string>
export type Letter = 'A' | 'B' | 'C'
export type Vertical = 'music' | 'film' | 'festival' | 'brand'

export interface Outcome {
  id: string; letter: Letter; name: Text; note: Text
  p: number; backers: number; guess: number | null; guesses: number
  media?: Media; acts?: number[]          // acts: which of the question's acts are in this line-up
  photo?: string                          // a real picture, see pictureOf
}
export interface Market {
  id: string; vertical: Vertical; question: Text; context: Text; criterion: Text
  b: number; status: 'open' | 'resolved'; winner: string | null; opened: number
  outcomes: Outcome[]; history: [number, number, number, number][]
  firsts: { handle: string; sim: boolean; p: number }[]
  kind: Kind; acts?: Act[]; early?: boolean; pic?: string      // pic: the sheet of three stills of a question with nothing to play
  real?: boolean           // real names and real material. A simulated crowd must then be said out loud wherever its numbers stand
  pulse?: Results | null   // phones get it only once the question is closed
  voted?: [fans: number, sim: number]      // the same two counts as in pulse, for everybody and at any time
}
export interface Ear {
  handle: string; code: string; sim: boolean; n: number; hits: number; score: number; brier: number
  best: { name: Text; letter: Letter; p: number }
}
export interface Spreader { handle: string; code: string; sim: boolean; direct: number; reach: number; score: number }
export interface TickerRow { kind: 'call' | 'join'; handle: string; sim: boolean; letter: Letter | null; p: number | null; via: string | null }
export interface TreeFan { c: string; h: string; s: boolean; o: Letter | null; p: string | null }
export interface Snapshot {
  arena: string; round: number; simAllowed: boolean
  kpi: { fans: number; sim: number; calls: number; points: number; invited: number; callers: number; wants: number }
  markets: Market[]; ears: Ear[]
  ticker: TickerRow[]; tree: TreeFan[]; spreaders: Spreader[]
  makers: Maker[]
  daily: string | null  // today's challenge
  paid?: string[]       // codes whose wallet just grew because a friend listened and called
  lights?: string       // a name the host just put on every big screen
}
export interface Maker { handle: string; code: string; sim: boolean; pulse: number; level: number }
export interface MyCall {
  no: number; market: string; outcome: string; p: number; at: string; points: number; worth: number; guessed: boolean
  gain: number | null   // what it added to my score; null while the question is open
}
export interface Me {
  id: string; code: string; handle: string; points: number; round: number; closed: number; friends: number
  host: { handle: string; call: { market: string; name: Text; letter: Letter; p: number } | null } | null
  calls: MyCall[]; intents: string[]
  ear: { score: number; brier: number; rank: number; of: number; n: number } | null
  pulse: { vote: number; lineup: number; feedback: number; daily: number; invite: number; spent: number; left: number }
  level: number
  next: { takes: [number, number]; detailed: [number, number]; quality: [number, number]; daily: boolean; hit: boolean } | null
  quality: { score: number | null; flags: Flag[] }
  seg: Seg | null; early: boolean; unlocked: Record<string, Media>      // what a locked test plays, by option, for those who may hear it
  daily: { market: string | null; done: boolean; streak: number }
  rewards: (Reward & { left: number; code: string | null; done: boolean })[]
  takes: Record<string, MyTake>
}
export interface MyTake {
  score: number; all: boolean; paid: { vote?: number; feedback?: number; daily?: number }      // all: every option heard or looked at
  why?: number[]; change?: number; want?: boolean; acts?: number[]; taps: [o: number, v: number][]
  crowd: { heat: number[][]; peak: (number | null)[] } | null
}
/** What the host's desk shows. Only with the PIN. */
export interface Desk {
  claims: { code: string; handle: string; title: Text; at: number; done: boolean }[]
  fans: { handle: string; sim: boolean; quality: number | null; takes: number; flags: Flag[]; out: boolean }[]
  rewards: Reward[]; daily: { on: boolean; market: string | null; done: number }
}
/** bullets: written by our rules. idea: one sentence a model added, shown with the AI mark. */
export interface Brief { bullets: string[]; idea?: string }

/** LMSR prices: softmax of q / b, shifted by the max so exp() cannot overflow. */
export function probs(q: number[], b: number): number[] {
  const top = Math.max(...q)
  const e = q.map(x => Math.exp((x - top) / b))
  const sum = e.reduce((a, x) => a + x, 0)
  return e.map(x => x / sum)
}

/** LMSR cost function, log-sum-exp form. */
export function cost(q: number[], b: number): number {
  const top = Math.max(...q)
  return top + b * Math.log(q.reduce((a, x) => a + Math.exp((x - top) / b), 0))
}

/** Price after spending `points` on an outcome now at `p`. */
export const priceAfter = (p: number, points: number, b: number) => 1 - (1 - p) * Math.exp(-points / b)

/** Shares bought for `points`; each pays 1 point if the outcome wins. Odds stop at 1%, so no long shot pays without limit. */
export const sharesFor = (price: number, points: number, b: number) => {
  const p = Math.max(price, 0.01)
  return points + b * Math.log(priceAfter(p, points, b) / p)
}

/** Friends each fan brings: fans who came through a friend, divided by all fans. Some call it K-factor. */
export const kFactor = (k: Snapshot['kpi']) => (k.fans ? k.invited / k.fans : 0)

/** How sure a fan is, as the engine reads it: a hunch, sure, certain. The last is also the most one fan can put on one question, in one call or several. */
export const SURE = [50, 150, 300]

/** A mark of honour for a fan who called the winner: 'first' if hardly anybody else had yet. It is never worth any Pulse. Backing every option is no opinion. */
export function markOf(m: Market, me: Pick<Me, 'handle' | 'calls'>): 'first' | 'right' | null {
  const calls = me.calls.filter(c => c.market === m.id), hit = calls.find(c => c.outcome === m.winner)
  if (!hit || calls.length === m.outcomes.length) return null
  return hit.p < 0.34 || m.firsts.some(f => f.handle === me.handle) ? 'first' : 'right'
}

/** Romanian counts: 1 fan, 8 fani, 25 de fani, 100 de fani. English: 1 fan, 8 fans. */
export function count(lang: Lang, n: number, shown: string, one: string, many: string): string {
  if (n === 1) return `${shown} ${one}`
  const de = lang === 'ro' && n >= 20 && (n % 100 === 0 || n % 100 >= 20)
  return `${shown} ${de ? 'de ' : ''}${many}`
}

/** "18 points", "18 puncte", "24 de puncte". */
export const points = (lang: Lang, n: number) => (lang === 'ro' ? count(lang, n, String(n), 'punct', 'puncte') : count(lang, n, String(n), 'point', 'points'))

export const pct = (p: number) => Math.round(p * 100)

/** Share of all picks in a market that went to this outcome. */
export function backing(m: Market, o: Outcome): number {
  const all = m.outcomes.reduce((a, x) => a + x.backers, 0)
  return all ? o.backers / all : 0
}

/** Outcome that beat its own backers' guess by the most. Needs 5 guesses. */
export function sleeper(m: Market): Outcome | null {
  let best: Outcome | null = null
  let lift = 0
  for (const o of m.outcomes) {
    if (o.guesses < 5 || o.guess === null) continue
    const d = backing(m, o) - o.guess
    if (d > lift) { lift = d; best = o }
  }
  return best
}

/** The strongest sleeper across every question. */
export function topSleeper(all: Market[]): Outcome | null {
  const lift = (m: Market, o: Outcome) => backing(m, o) - o.guess!
  const found = all.flatMap(m => { const o = sleeper(m); return o ? [{ o, by: lift(m, o) }] : [] })
  return found.sort((a, b) => b.by - a.by)[0]?.o ?? null
}

export const leader = (m: Market) =>
  m.outcomes.find(o => o.id === m.winner) ?? m.outcomes.reduce((a, o) => (o.p > a.p ? o : a))
