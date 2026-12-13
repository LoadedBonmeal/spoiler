import type { Text } from './game.ts'

/**
 * What a test tells a company. A test is a question whose options can be heard or seen.
 * The fan plays them, marks the moment that grabs them, makes the call and says why in three taps.
 * Everything here is plain arithmetic on those takes: no model decides anything.
 */
export const KINDS = ['plain', 'hook', 'teaser', 'poster', 'duel', 'lineup'] as const
export type Kind = (typeof KINDS)[number]
/**
 * src code: drawn or played by the app itself. src file: uploaded by the host.
 * src yt: a section of a video on YouTube, played by YouTube's own player. from: where it starts, by: the channel, tall: filmed upright (9:16). All times in ms.
 */
export interface Media { src: 'code' | 'file' | 'yt'; id: string; dur: number; type?: string; from?: number; by?: string; tall?: true }
/** look: one of our own invented people. photo: the real one, see pictureOf. clip: a section of their own official video. home: only for acts that really exist. */
export interface Act { name: Text; tag: Text; look: number; photo?: string; clip?: Media; home?: 'ro' | 'int' }
/** A real picture as the app draws it, in pixels: 'yt:<video>' is the picture YouTube shows for a video ('yt:<video>:tall' for an upright one, whose sides are empty), anything else is a file in public/art/real. */
export const pictureOf = (x: { photo?: string; media?: Media; clip?: Media }): string | null => {
  const m = x.media ?? x.clip
  return x.photo ?? (m?.src === 'yt' && m.id ? `yt:${m.id}${m.tall ? ':tall' : ''}` : null)
}
/** The 11 characters that name a video, from any address YouTube hands out (watch, share, shorts, live, embed), or null. */
export function videoId(link: string): string | null {
  const s = link.trim()
  if (/^[\w-]{11}$/.test(s)) return s
  try {
    const u = new URL(/^https?:/.test(s) ? s : `https://${s}`), host = u.hostname.replace(/^(www|m|music)\./, '')
    const id = host === 'youtu.be' ? u.pathname.slice(1) : /^youtube(-nocookie)?\.com$/.test(host) ? u.searchParams.get('v') ?? /^\/(?:shorts|live|embed)\/([\w-]+)/.exec(u.pathname)?.[1] : null
    return id && /^[\w-]{11}$/.test(id) ? id : null
  } catch { return null }
}

/** What the phone reports. v: milliseconds, or one of 12 zones of a poster (3 across, 4 down). */
export interface Take {
  ms: number; heard: number[]; taps: [o: number, v: number][]; acts?: number[]
  why?: number[]; change?: number; want?: boolean
  flags?: Flag[]                  // what the server saw at the moment of the call
}
export type Flag = 'SPEED' | 'ODD' | 'HEDGE' | 'SAME' | 'SKIP'
export type Seg = [age: number | null, type: number | null]

/** The one number a fan sees. It is earned by taking part only, never by being right, so no forecast can buy a reward. */
export const PAY = { vote: 20, lineup: 20, feedback: 50, daily: 75, invite: 200 } as const
export const GOOD = 60            // a take from here on is a quality take
export const LEVELS: Text[] = [{ en: 'Explorer', ro: 'Explorator' }, { en: 'Trend Hunter', ro: 'Vânător de trenduri' }, { en: 'Tastemaker', ro: 'Creator de trenduri' }, { en: 'Golden Ears', ro: 'Ureche de aur' }]
export const AGES: Text[] = [{ en: 'Under 18', ro: 'Sub 18' }, { en: '18 to 24', ro: '18–24' }, { en: '25 to 34', ro: '25–34' }, { en: '35 and over', ro: '35+' }]
export const TYPES: Text[] = [{ en: 'Live shows', ro: 'Concerte' }, { en: 'Playlists', ro: 'Playlisturi' }, { en: 'Short videos', ro: 'Clipuri scurte' }, { en: 'Radio and TV', ro: 'Radio și TV' }]

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))
const sum = (a: number[]) => a.reduce((x, y) => x + y, 0)

/** The question a take belongs to, as far as scoring needs it. durs: 0 where an option has no material. */
export interface Frame { kind: Kind; durs: number[] }

/** How much of the material was heard or seen, 0 to 1. */
export function share(f: Frame, t: Take): number {
  if (f.kind === 'lineup') return t.acts?.length ? Math.min(1, t.ms / 6000) : 0
  if (f.kind === 'plain') return Math.min(1, t.ms / 4000)
  const due = f.durs.map(d => (f.kind === 'poster' ? Math.min(d, 3000) : d))
  return sum(due) ? sum(due.map((d, i) => Math.min(t.heard[i] ?? 0, d))) / sum(due) : 0
}
/** Did the fan show a moment, not only a choice? o: the option called. */
export function moment(f: Frame, t: Take, o: number, guessed: boolean): boolean {
  if (f.kind === 'lineup') return !!t.acts?.length
  if (f.kind === 'plain') return guessed
  return t.taps.some(([x]) => (f.durs[o] ? x === o : f.durs[x] > 0))
}
/** 0 to 100: listening, a moment, full feedback; less for rushing, for backing everything, for impossible data. Nothing heard and no moment shown is worth nothing. */
export function takeScore(f: Frame, t: Take, o: number, guessed: boolean, hedged: boolean): number {
  const said = (t.why?.length ? 8 : 0) + (t.change === undefined ? 0 : 6) + (t.want === undefined ? 0 : 6)
  const lost = (t.flags?.includes('SPEED') ? 30 : 0) + (t.flags?.includes('ODD') ? 40 : 0) + (hedged ? 20 : 0)
  const seen = share(f, t), shown = moment(f, t, o, guessed)
  return clamp(Math.round(40 * (shown ? 1 : Math.min(1, 4 * seen)) + 30 * seen) + (shown ? 10 : 0) + said - lost, 0, 100)
}

export interface Scored { score: number; share: number; o: number; take: Take; hedged: boolean }
/** The Quality Score of a fan, from all their takes. */
export function quality(all: Scored[]): { score: number | null; flags: Flag[] } {
  if (!all.length) return { score: null, flags: [] }
  const flags = new Set<Flag>(all.flatMap(t => [...(t.take.flags ?? []), ...(t.hedged ? ['HEDGE' as const] : [])]))
  const same = new Map<string, number>()
  for (const t of all) { const k = `${t.o} ${t.take.why?.join() ?? ''}`; same.set(k, (same.get(k) ?? 0) + 1) }
  const repeats = Math.max(...same.values()) >= 3
  if (repeats) flags.add('SAME')
  if (sum(all.map(t => t.share)) / all.length < 0.5) flags.add('SKIP')
  const steady = all.length >= 3 && all.every(t => t.share >= 0.8) && !flags.size
  return { score: clamp(Math.round(sum(all.map(t => t.score)) / all.length) + (repeats ? -15 : 0) + (steady ? 10 : 0), 0, 100), flags: [...flags] }
}
/** How much a fan's takes count in the results a company sees. The forecast itself is never weighted: it is the game. */
export const weight = (q: number | null, out: boolean) => (out || q === null || q < 40 ? 0 : q < GOOD ? 0.5 : 1)

export function level(x: { good: number; detailed: number; quality: number | null; daily: boolean; hit: boolean }): number {
  const q = x.quality ?? 0
  const maker = x.good >= 3 && x.detailed >= 2 && q >= 75 && x.daily
  return maker && q >= 85 && x.hit ? 3 : maker ? 2 : x.good >= 2 ? 1 : 0
}

// ------------------------------------------------------------- results

export interface Group { g: number; fans: number; heads: number[]; want: number | null }
export interface Reach {
  acts: number[]; sets: { reach: number; freq: number }[]
  best: { acts: number[]; reach: number; freq: number; steps: number[] }
  raw: { acts: number[]; sets: number[]; best: { acts: number[]; reach: number } }
}
export interface Verdict { v: 'wait' | 'invest' | 'rework' | 'drop'; o: number | null; why: 'few' | 'demo' | 'neither' | 'cold' | 'lead' | 'close' | 'split' | 'reach' | 'swap'; lead: number; need: number; add?: number; cut?: number
  /** How solid it is: this many more trusted fans, all for option `over`, would overturn it. */
  hold?: number; over?: number
}
export interface Results {
  n: number; trusted: number; sim: number      // sim: how many of the n are simulated fans
  left: Partial<Record<Flag | 'OUT', number>>
  heads: number[]; headsT: number[]; heard: (number | null)[]
  heat: number[][]; peak: (number | null)[]; first: (number | null)[]
  why: [tag: number, pct: number][][]; change: [tag: number, pct: number][]
  want: (number | null)[]; wantAll: number | null
  seg: { age: Group[]; type: Group[]; hidden: number }
  reach?: Reach; verdict: Verdict
}
/** One fan's take on this question, with the weight the fan has earned. */
export interface Vote { o: number; take: Take; w: number; seg: Seg | null; flags: Flag[]; out: boolean; sim?: boolean }

const BINS = 32, ZONES = 12, GROUP = 10
const part = (n: number, all: number) => (all ? n / all : 0)
const pct = (n: number, all: number) => Math.round(100 * part(n, all))
const top3 = (tags: number[], of: number): [number, number][] => {
  const n = new Map<number, number>()
  for (const t of tags) n.set(t, (n.get(t) ?? 0) + 1)
  return [...n].sort((a, b) => b[1] - a[1] || a[0] - b[0]).slice(0, 3).map(([t, c]) => [t, pct(c, of)])
}

/** Share of people who find at least one act they want in a set, and how many they find. Every set of three is tried: the three best acts are rarely the best three. */
export function reachOf(votes: { acts: number[]; w: number }[], n: number, sets: number[][]): Reach | null {
  const all = votes.filter(v => v.acts.length && v.w > 0)
  if (all.length < GROUP) return null
  const of = (set: number[], by: typeof votes, one = false) => {
    const total = sum(by.map(v => (one ? 1 : v.w)))
    let r = 0, f = 0
    for (const v of by) { const hit = v.acts.filter(a => set.includes(a)).length, w = one ? 1 : v.w; if (hit) r += w; f += w * hit }
    return { reach: part(r, total), freq: part(f, total) }
  }
  const trios: number[][] = []
  for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) for (let c = b + 1; c < n; c++) trios.push([a, b, c])
  const best = (by: typeof votes, one = false) => trios.map(acts => ({ acts, ...of(acts, by, one) })).reduce((x, y) => (y.reach > x.reach + 1e-9 || (Math.abs(y.reach - x.reach) < 1e-9 && y.freq > x.freq + 1e-9) ? y : x))
  const acts = Array.from({ length: n }, (_, i) => of([i], all).reach), b = best(all)
  // Strongest first, then whoever adds most.
  const order: number[] = []
  while (order.length < 3) order.push(b.acts.filter(x => !order.includes(x)).reduce((x, y) => (of([...order, y], all).reach > of([...order, x], all).reach ? y : x)))
  const everybody = votes.filter(v => v.acts.length), r = best(everybody, true)
  return {
    acts, sets: sets.map(s => of(s, all)),
    best: { ...b, acts: order, steps: order.map((_, i) => of(order.slice(0, i + 1), all).reach) },
    raw: { acts: acts.map((_, i) => of([i], everybody, true).reach), sets: sets.map(s => of(s, everybody, true).reach), best: { acts: r.acts, reach: r.reach } },
  }
}

/** Both shares are on screen as whole numbers, so whoever subtracts them must get this. */
const gap = (a: number, b: number) => Math.round(100 * a) - Math.round(100 * b)
/** Where a plain vote would have picked the wrong thing: its pick, then the pick of the fans who count. Null if they agree, if either is a tie as it stands on screen, or if too few count to decide anything (as in the verdict). */
export function misled(r: Pick<Results, 'heads' | 'headsT' | 'trusted'>): [number, number] | null {
  if (r.trusted < 20) return null
  const first = (h: number[]) => { const p = h.map(x => Math.round(100 * x)), hi = Math.max(...p); return p.indexOf(hi) === p.lastIndexOf(hi) ? p.indexOf(hi) : -1 }
  const a = first(r.heads), b = first(r.headsT)
  return a < 0 || b < 0 || a === b ? null : [a, b]
}
/** leads: the option the forecast favours. sets: the acts behind each option of a line-up. */
export function verdictOf(kind: Kind, r: Pick<Results, 'trusted' | 'headsT' | 'want' | 'wantAll'>, answers: number, leads: number, reach?: Reach | null, sets?: number[][]): Verdict {
  const order = r.headsT.map((_, i) => i).sort((a, b) => r.headsT[b] - r.headsT[a] || a - b)
  const top = order[0], lead = gap(r.headsT[top], r.headsT[order[1]]), need = Math.max(10, Math.round(100 / Math.sqrt(Math.max(1, r.trusted))))
  const say = (v: Verdict['v'], o: number | null, why: Verdict['why'], more = {}): Verdict => ({ v, o, why, lead, need, ...more })
  if (r.trusted < 20) return say('wait', null, 'few')
  if (kind === 'lineup') {
    if (!reach || !sets) return say('wait', null, 'few')
    const sel = reach.sets.map((_, i) => i).sort((a, b) => reach.sets[b].reach - reach.sets[a].reach || a - b)[0]
    if (reach.best.reach < 0.5) return say('drop', null, 'cold')
    if (reach.sets[sel].reach >= 0.75 && reach.best.reach - reach.sets[sel].reach <= 0.05) return say('invest', sel, 'reach')
    const by = (a: number, b: number) => reach.acts[b] - reach.acts[a] || a - b
    return say('rework', sel, 'swap', { add: reach.best.acts.filter(a => !sets[sel].includes(a)).sort(by)[0], cut: sets[sel].filter(a => !reach.best.acts.includes(a)).sort(by).at(-1) })
  }
  if (kind === 'duel' && r.headsT[2] >= 0.4) return say('drop', null, 'neither')
  if (r.wantAll !== null && r.wantAll < 25 && answers >= 10) return say('drop', null, 'cold')
  const wants = r.want[top] !== null && r.want[top]! >= 50
  if (lead >= need && leads === top && wants) return say('invest', top, 'lead')
  return say('rework', top, lead < need ? 'close' : leads !== top ? 'split' : 'cold')
}

/** Simulated fans never turn real work down. demo: some of those who voted are simulated and the names are real. */
export const gentle = (v: Verdict, demo: boolean): Verdict => (demo && v.v === 'drop' ? { v: 'wait', o: null, why: 'demo', lead: v.lead, need: v.need } : v)

/** The smallest number of new trusted fans, all against it, that would overturn an INVEST or a DROP. weight: what the trusted fans weigh together. */
export function solid(v: Verdict, headsT: number[], weight: number, trusted: number): { hold: number; over: number } | null {
  const neither = v.why === 'neither'
  if (!neither && !(v.v === 'invest' && v.why === 'lead')) return null
  const top = neither ? 2 : v.o!, over = [0, 1, 2].filter(i => i !== top).sort((a, b) => headsT[b] - headsT[a] || a - b)[0]
  for (let k = 1; k <= 999; k++) {
    const a = (headsT[top] * weight) / (weight + k), b = (headsT[over] * weight + k) / (weight + k)
    if (neither ? a < 0.4 : gap(a, b) < Math.max(10, Math.round(100 / Math.sqrt(trusted + k)))) return { hold: k, over }
  }
  return null
}

export function results(f: Frame, votes: Vote[], leads: number, sets?: number[][], acts = 0): Results {
  const good = votes.filter(v => v.w > 0), all = sum(good.map(v => v.w)), opts = [0, 1, 2]
  const heads = opts.map(i => part(votes.filter(v => v.o === i).length, votes.length))
  const weigh = (list: Vote[]) => { const t = sum(list.map(v => v.w)); return opts.map(i => part(sum(list.filter(v => v.o === i).map(v => v.w)), t)) }
  const headsT = weigh(good)
  const left: Results['left'] = {}
  for (const v of votes) if (!v.w) { const k = v.out ? 'OUT' : v.flags[0] ?? 'SKIP'; left[k] = (left[k] ?? 0) + 1 }

  const zones = f.kind === 'poster', bins = zones ? ZONES : BINS
  const heat = opts.map(() => new Array<number>(bins).fill(0)), taps: number[][] = [[], [], []], firsts: number[][] = [[], [], []]
  for (const v of good) {
    const seen = new Set<number>()
    for (const [o, at] of v.take.taps) {
      if (!f.durs[o] || zones && seen.has(o)) continue       // posters: only where the eye went first
      heat[o][zones ? at : Math.min(bins - 1, Math.floor((at * bins) / f.durs[o]))] += v.w
      taps[o].push(at)
      if (!seen.has(o)) { seen.add(o); firsts[o].push(at) }
    }
  }
  const peak = opts.map(o => { const hi = Math.max(...heat[o]); return taps[o].length < 5 || !hi ? null : zones ? heat[o].indexOf(hi) : Math.round(((heat[o].indexOf(hi) + 0.5) * f.durs[o]) / bins / 100) / 10 })
  const first = opts.map(o => { const s = firsts[o].sort((a, b) => a - b); return zones || s.length < 5 ? null : Math.round(s[s.length >> 1] / 100) / 10 })

  const said = good.filter(v => v.take.why?.length), order = opts.slice().sort((a, b) => headsT[b] - headsT[a] || a - b)
  const yes = (list: Vote[]) => { const a = list.filter(v => v.take.want !== undefined); return a.length < 5 ? null : pct(sum(a.filter(v => v.take.want).map(v => v.w)), sum(a.map(v => v.w))) }
  const want = opts.map(o => yes(good.filter(v => v.o === o)))

  // Groups under ten people are never shown on their own.
  let hidden = 0
  const groups = (k: 0 | 1): Group[] => {
    const make = (g: number, list: Vote[]): Group => ({ g, fans: list.length, heads: weigh(list), want: yes(list) })
    const by = opts.concat(3).map(g => good.filter(v => v.seg?.[k] === g)), small = by.filter(l => l.length && l.length < GROUP).flat()
    const out = by.flatMap((l, g) => (l.length >= GROUP ? [make(g, l)] : []))
    if (small.length >= GROUP) out.push(make(-1, small)); else if (k === 0) hidden += small.length
    if (k === 0) hidden += good.filter(v => v.seg?.[0] == null).length
    return out.length < 2 ? [] : out
  }
  const age = groups(0), type = groups(1)
  const reach = f.kind === 'lineup' && sets ? reachOf(votes.map(v => ({ acts: v.take.acts ?? [], w: v.w })), acts, sets) : null
  const answers = good.filter(v => v.take.want !== undefined).length
  const base = { trusted: good.length, headsT, want, wantAll: yes(good) }
  const verdict = verdictOf(f.kind, base, answers, leads, reach, sets)
  return {
    n: votes.length, sim: votes.filter(v => v.sim).length, left, heads, ...base,
    heard: opts.map(o => (f.durs[o] && good.length ? pct(sum(good.map(v => v.w * Math.min(1, (v.take.heard[o] ?? 0) / f.durs[o]))), all) : null)),
    heat: heat.map(h => { const hi = Math.max(...h); return h.map(x => (hi ? Math.round((x / hi) * 100) / 100 : 0)) }), peak, first,
    why: opts.map(o => { const l = said.filter(v => v.o === o); return top3(l.flatMap(v => v.take.why!), l.length) }),
    change: (l => top3(l.map(v => v.take.change!), l.length))(good.filter(v => v.o === order[0] && v.take.change !== undefined)),
    seg: { age, type, hidden }, ...(reach && { reach }),
    // A DROP that stands on two reasons does not turn when one of them goes.
    verdict: { ...verdict, ...(!(verdict.why === 'neither' && base.wantAll !== null && base.wantAll < 25) && solid(verdict, headsT, all, good.length)) },
  }
}

// ------------------------------------------------------------- rewards

export interface Reward { id: string; title: Text; cost: number; level: number; stock: number; adult: boolean; kind: 'early' | 'lights' | 'host' }
/** Both are things the app itself can do, so nobody is promised anything a partner has not offered. */
export const REWARDS: Reward[] = [
  // Fans at level 1 have this anyway; it lets a new one in sooner.
  { id: 'early', title: { en: 'First listen', ro: 'Prima ascultare' }, cost: 100, level: 0, stock: 999, adult: false, kind: 'early' },
  { id: 'lights', title: { en: 'Your name on the big screen', ro: 'Numele tău pe ecranul mare' }, cost: 150, level: 0, stock: 50, adult: false, kind: 'lights' },
]
/** The day in Bucharest. ponytail: winter time only, one hour off in summer. */
export const dayOf = (now: number) => Math.floor((now + 7.2e6) / 864e5)
