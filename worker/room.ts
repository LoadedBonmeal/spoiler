import { DurableObject } from 'cloudflare:workers'
import { probs, sharesFor, SURE, type Desk, type Letter, type Market, type Me, type Snapshot, type Text, type Vertical } from '../shared/game.ts'
import { cleanName, sameName } from '../shared/names.ts'
import {
  dayOf, gentle, GOOD, level, moment, PAY, quality, results, REWARDS, share, takeScore, weight,
  type Act, type Flag, type Frame, type Kind, type Media, type Results, type Reward, type Scored, type Seg, type Take, type Vote,
} from '../shared/pulse.ts'
import { CHANGE, WHY } from '../shared/tags.ts'
import { friendCode, left, linkCode, newKey, newTicket, readCode, readTicket, roomCode } from './door.ts'
import { load, save, typeOf, type Slice } from './media.ts'
import { any, demo, dice, LETTERS, LIKELY, newClaim, newCode, newHandle, preset, type NewMarket } from './rooms.ts'

/** Refusals the caller is told about. Anything else is a bug and becomes a 500. */
export class Fail extends Error {}

interface Info { round: number; liquidity: number; sim: boolean }
interface Out { id: string; letter: Letter; name: Text; note: Text; q: number; media?: Media; acts?: number[]; photo?: string }
interface Mkt {
  id: string; vertical: Vertical; question: Text; context: Text; criterion: Text
  b: number; opened: number; winner: string | null; outcomes: Out[]
  kind?: Kind; acts?: Act[]; early?: boolean; pic?: string; real?: boolean; sim?: NewMarket['sim']
}
interface Fan { id: string; code: string; handle: string; parent: string | null; points: number; sim: boolean; at: number; info: FanInfo }
/** What a fan has earned by contributing. Absent means nothing yet. */
interface FanInfo {
  seg?: Seg; pulse?: Partial<Record<keyof typeof PAY, number>>; spent?: number
  daily?: [day: number, streak: number]; invited?: number; paidUp?: boolean; early?: boolean; adult?: boolean; out?: boolean
}
type Kept = Take & { paid?: { vote?: number; feedback?: number; daily?: number } }
interface Claim { code: string; fan: string; reward: string; at: number; done: boolean }
interface Standing { scored: Scored[]; quality: { score: number | null; flags: Flag[] }; weight: number; level: number; good: number; detailed: number; hit: boolean }
interface Call {
  no: number; request: string; market: string; outcome: string; fan: string
  points: number; shares: number; first: boolean; at: number
  p: number        // what the screen showed
  crowd: number    // the same without this fan's own points, so nobody scores off a price they moved
  probs: number[]  // every option, after the call
}

interface Rank { fan: Fan; n: number; hits: number; first: number; best: Call; score: number; brier: number }

const SCHEMA = `
  create table room (one integer primary key check (one = 1), round integer not null, liquidity real not null, sim integer not null);
  create table markets (id text primary key, position integer not null, info text not null, winner text);
  create table outcomes (id text primary key, market text not null references markets(id), letter text not null, info text not null, q real not null default 0) without rowid;
  create table fans (id text primary key, code text not null, handle text not null, parent text references fans(id), points integer not null check (points >= 0), sim integer not null, at integer not null, info text not null default '{}') without rowid;
  create table calls (no integer primary key, request text not null, market text not null, outcome text not null, fan text not null,
    points integer not null, shares real not null, p real not null, crowd real not null, probs text not null, first integer not null, at integer not null);
  create table guesses (fan text not null, outcome text not null, pct integer not null, primary key (fan, outcome)) without rowid;
  create table intents (fan text not null, market text not null, primary key (fan, market)) without rowid;
`
/** Came later, so rooms from before get them on their next wake. */
const PULSE = `
  create table if not exists takes (fan text not null, market text not null, info text not null, at integer not null, primary key (fan, market)) without rowid;
  create table if not exists claims (code text primary key, fan text not null, reward text not null, at integer not null, done integer not null default 0) without rowid;
`
const TABLES = ['media', 'claims', 'takes', 'intents', 'guesses', 'calls', 'outcomes', 'markets', 'fans', 'room']
const MAX_FANS = 5_000, MAX_MARKETS = 12
/** A number from 0, as likely as its weight. */
const draw = (w: number[]) => { let r = dice.roll() * w.reduce((a, b) => a + b, 0); const i = w.findIndex(x => (r -= x) < 0); return i < 0 ? w.length - 1 : i }
const wobble = () => dice.roll() + dice.roll() + dice.roll() - 1.5
const clampMs = (v: number, hi: number) => Math.round(Math.min(hi, Math.max(0, v)))
// The free plan writes 100,000 rows a day across all rooms, and running out would
// also block closing a question. New fans stop first, then new calls.
const JOIN_ROWS = 45_000, CALL_ROWS = 55_000

/** Share of one conversion credited to the ancestor `hop` levels up a chain `chain` levels long. */
export const creditWeight = (hop: number, chain: number) =>
  ([[], [1], [0.625, 0.375], [0.5, 0.3, 0.2]][Math.min(chain, 3)])[hop - 1] ?? 0

type View = 'fan' | 'stage'
const render = (s: Snapshot, view: View) =>
  JSON.stringify(view === 'stage' ? s : {
    ...s, ticker: [], tree: [], spreaders: [], makers: [],
    markets: s.markets.map(m => ({ ...m, history: [], pulse: m.status === 'resolved' ? m.pulse : null })),
  })

/**
 * One room: its data, its rules and its open sockets.
 *
 * SQLite holds the truth. Memory holds a copy, loaded once per wake, so reads
 * are free. Each change is checked, written in one transaction, then applied to
 * the copy, with no await in between, so two calls can never interleave.
 *
 * ponytail: a wake reads every row (about 5,000 for 1,000 fans). The free plan
 * allows 5M a day, so roughly 1,000 wakes. Store a packed copy if rooms grow.
 */
export class Room extends DurableObject<Env> {
  #sql: SqlStorage
  #info: Info | null = null
  #markets = new Map<string, Mkt>()
  #fans = new Map<string, Fan>()
  #codes = new Map<string, Fan>()
  #handles = new Set<string>()
  #calls: Call[] = []
  #byFan = new Map<string, Call[]>()
  #requests = new Map<string, Call>()
  #guesses = new Map<string, number>()      // `${fan} ${outcome}`
  #intents = new Set<string>()              // `${fan} ${market}`
  #flips = new Map<string, number>()
  #ranks: Rank[] | null = null   // only a closing question changes it
  #takes = new Map<string, Map<string, Kept>>()      // market, then fan
  #claims = new Map<string, Claim>()
  #standings = new Map<string, Standing>()
  #results = new Map<string, Results | null>()
  #lights: string | null = null             // a name on its way to the big screens
  #paid: string[] = []                     // codes of inviters paid since the last push
  #day = 0
  #written = 0
  #queued = false
  #clock = Date.now                        // moved back while a room is filled with its opening crowd

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env)
    this.#sql = ctx.storage.sql
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'))
    this.#load()
  }

  #load() {
    for (const m of [this.#markets, this.#fans, this.#codes, this.#handles, this.#byFan, this.#requests, this.#guesses, this.#intents, this.#takes, this.#claims, this.#standings, this.#results]) m.clear()
    this.#calls = []
    this.#info = null
    this.#ranks = null
    // Addresses nobody has set up stay empty: no tables, no writes.
    if (!this.#rows("select 1 from sqlite_master where name = 'room'").length) return
    const r = this.#rows('select * from room')[0]
    if (!r) return
    if (!this.#rows('pragma table_info(fans)').some(c => c.name === 'info')) this.#rows("alter table fans add column info text not null default '{}'")
    this.#rows(PULSE)
    this.#info = { round: r.round as number, liquidity: r.liquidity as number, sim: !!r.sim }
    for (const m of this.#rows('select * from markets order by position')) {
      this.#markets.set(m.id as string, { ...JSON.parse(m.info as string), id: m.id, winner: m.winner, outcomes: [] })
    }
    for (const o of this.#rows('select * from outcomes order by letter')) {
      this.#markets.get(o.market as string)!.outcomes.push({ ...JSON.parse(o.info as string), id: o.id, letter: o.letter, q: o.q })
    }
    for (const f of this.#rows('select * from fans order by at')) this.#keepFan({ ...f, sim: !!f.sim, info: JSON.parse(f.info as string) } as unknown as Fan)
    for (const c of this.#rows('select * from calls order by no')) this.#keepCall({ ...c, probs: JSON.parse(c.probs as string), first: !!c.first } as unknown as Call)
    for (const g of this.#rows('select * from guesses')) this.#guesses.set(`${g.fan} ${g.outcome}`, g.pct as number)
    for (const i of this.#rows('select * from intents')) this.#intents.add(`${i.fan} ${i.market}`)
    for (const t of this.#rows('select * from takes order by at')) this.#keepTake(t.market as string, t.fan as string, JSON.parse(t.info as string))
    for (const c of this.#rows('select * from claims')) this.#claims.set(c.code as string, { ...c, done: !!c.done } as unknown as Claim)
    // What today has cost so far, worked out again after every wake.
    this.#day = Math.floor(Date.now() / 864e5)
    const today = (x: { at: number }) => x.at >= this.#day * 864e5
    const before = this.ctx.storage.kv.get<[day: number, rows: number]>('written')      // rounds wiped today
    this.#written = (before?.[0] === this.#day ? before[1] : 0) + [...this.#fans.values()].filter(today).length + 8 * this.#calls.filter(today).length
  }

  #rows(q: string, ...a: SqlStorageValue[]) {
    const cursor = this.#sql.exec(q, ...a)
    const rows = cursor.toArray()
    this.#written += cursor.rowsWritten
    return rows
  }
  #within(limit: number, refusal: string) {
    const day = Math.floor(Date.now() / 864e5)
    if (day !== this.#day) { this.#day = day; this.#written = 0 }
    if (this.#written >= limit) throw new Fail(refusal)
  }
  /** Counts one more paid answer, unless today's are used up. worker/claude.ts asks one object for all rooms. */
  paid(limit: number): boolean {
    const today = dayOf(Date.now()), [day, n] = this.ctx.storage.kv.get<[number, number]>('claude') ?? [0, 0], used = day === today ? n : 0
    if (used < limit) this.ctx.storage.kv.put('claude', [today, used + 1])
    return used < limit
  }
  #tx = (work: () => void) => this.ctx.storage.transactionSync(work)
  #keepFan(f: Fan) { this.#fans.set(f.id, f); this.#codes.set(f.code, f); this.#handles.add(f.handle) }
  #keepCall(c: Call) {
    this.#calls.push(c)
    this.#requests.set(c.request, c)
    const mine = this.#byFan.get(c.fan)
    if (mine) mine.push(c); else this.#byFan.set(c.fan, [c])
  }

  #ready(slug: string): Info {
    const known = preset(slug)
    if (!this.#info && known) this.#reset(slug, known.liquidity, known.crowd)
    if (!this.#info) throw new Fail('NO_ARENA')
    return this.#info
  }
  #fan(id: string): Fan {
    const f = this.#fans.get(id)
    if (!f) throw new Fail('NO_FAN')
    return f
  }
  #find(outcome: string): { m: Mkt; o: Out } {
    for (const m of this.#markets.values()) {
      const o = m.outcomes.find(x => x.id === outcome)
      if (o) return { m, o }
    }
    throw new Fail('NO_MARKET')
  }
  #prices = (m: Mkt) => probs(m.outcomes.map(o => o.q), m.b)

  // ------------------------------------------------------------- fans

  /** The phone picks its own secret id, so a join retried after a lost answer finds the same fan. */
  #join(id: string, ref: string | null, sim: boolean): Fan {
    const known = this.#fans.get(id)
    if (known) return known
    if (this.#fans.size >= MAX_FANS) throw new Fail('FULL')
    this.#within(JOIN_ROWS, 'FULL')
    let handle = newHandle(), code = newCode()
    for (let i = 0; this.#handles.has(handle); i++) { if (i > 200) throw new Fail('FULL'); handle = newHandle() }
    while (this.#codes.has(code)) code = newCode()
    const f: Fan = { id, code, handle, parent: (ref && this.#codes.get(ref)?.id) || null, points: 1000, sim, at: this.#clock(), info: {} }
    this.#rows('insert into fans values (?, ?, ?, ?, ?, ?, ?, ?)', f.id, f.code, f.handle, f.parent, f.points, +f.sim, f.at, '{}')
    this.#keepFan(f)
    return f
  }

  /** take: what the phone saw the fan do with the material. A question keeps the first one. */
  #place(fanId: string, outcome: string, points: number, request: string, take?: Kept) {
    if (!Number.isInteger(points) || points < SURE[0] || points > SURE[2]) throw new Fail('BAD_POINTS')
    const f = this.#fan(fanId)
    const prior = this.#requests.get(request)
    if (prior) {                              // a retry of a call that already landed
      if (prior.fan !== fanId) throw new Fail('BAD_REQUEST')
      return
    }
    const { m, o } = this.#find(outcome)
    if (m.winner) throw new Fail('CLOSED')
    if (m.early && !this.#mayEarly(f)) throw new Fail('LOCKED')
    const mine = this.#byFan.get(fanId) ?? []
    // Only simulated fans have a budget: it spreads the opening crowd over the questions. For a person the one limit is how much they can say on one question.
    if (f.sim ? f.points < points : mine.reduce((a, c) => a + (c.market === m.id ? c.points : 0), points) > SURE[2]) throw new Fail('SHORT')
    this.#within(CALL_ROWS, 'LIMIT')

    const p = this.#prices(m)[m.outcomes.indexOf(o)]
    const shares = sharesFor(p, points, m.b)
    const q = o.q + shares
    const own = (x: Out) => mine.reduce((a, c) => a + (c.outcome === x.id ? c.shares : 0), 0)
    const c: Call = {
      no: this.#calls.length + 1, request, market: m.id, outcome, fan: fanId, points, shares, p,
      crowd: probs(m.outcomes.map(x => x.q - own(x)), m.b)[m.outcomes.indexOf(o)],
      probs: probs(m.outcomes.map(x => (x === o ? q : x.q)), m.b), first: !mine.some(x => x.outcome === outcome), at: this.#clock(),
    }
    this.#tx(() => {
      this.#rows('update outcomes set q = ? where id = ?', q, o.id)
      if (f.sim) this.#rows('update fans set points = ? where id = ?', f.points - points, f.id)
      this.#rows('insert into calls values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)', c.no, c.request, c.market, c.outcome, c.fan, c.points, c.shares, c.p, c.crowd, JSON.stringify(c.probs), +c.first, c.at)
    })
    o.q = q
    if (f.sim) f.points -= points
    this.#keepCall(c)
    this.#stale(f)                            // the price moved, and backing everything costs trust
    if (take && !this.#takes.get(m.id)?.has(f.id)) { this.#keepTake(m.id, f.id, take); this.#settle(f, m) }
  }

  // ------------------------------------------------------------- takes, Pulse and reputation

  #keepTake(market: string, fan: string, t: Kept) {
    const all = this.#takes.get(market) ?? new Map<string, Kept>()
    this.#takes.set(market, all.set(fan, t))
  }
  #mayEarly = (f: Fan) => f.sim || !!f.info.early || this.#standing(f).level > 0
  #frame = (m: Mkt): Frame => ({ kind: m.kind ?? 'plain', durs: m.outcomes.map(o => o.media?.dur ?? 0) })
  /** Every option heard or looked at, as today's challenge asks. */
  #all = (f: Frame, t: Take) => (f.kind === 'plain' ? t.ms >= 4000 : f.kind === 'lineup' ? share(f, t) >= 1 : f.durs.every((d, i) => t.heard[i] >= 0.8 * (f.kind === 'poster' ? Math.min(d, 3000) : d)))
  /** The option a fan called first: that is the vote. */
  #vote = (fan: string, m: Mkt) => m.outcomes.findIndex(o => o.id === this.#byFan.get(fan)!.find(c => c.market === m.id)!.outcome)

  /**
   * What the phone reports is held against the server's clock: nobody can have listened longer than
   * they have been here, minus what earlier takes already used.
   * ponytail: attention is reported by the phone and only bounded here. Sign play sessions if real prizes ever depend on it.
   */
  #readTake(f: Fan, m: Mkt, raw: unknown): Kept {
    const frame = this.#frame(m), t = (raw ?? {}) as Record<string, unknown>, int = (v: unknown, hi: number) => (Number.isInteger(v) && (v as number) >= 0 && (v as number) <= hi ? v as number : null)
    let used = 0
    for (const all of this.#takes.values()) used += all.get(f.id)?.ms ?? 0
    const here = Math.max(0, this.#clock() - f.at - used)
    const said = int(t.ms, 864e5) ?? 0, ms = Math.min(said, here)
    const heard = [0, 1, 2].map(i => int(Array.isArray(t.heard) ? t.heard[i] : null, 864e5) ?? 0), total = heard.reduce((a, b) => a + b, 0)
    const list = Array.isArray(t.taps) ? t.taps as unknown[] : [], most = frame.kind === 'poster' ? () => 11 : (o: number) => Math.min(heard[o] + 500, frame.durs[o])
    const taps = list.slice(0, 12).flatMap(x => {
      const o = int(Array.isArray(x) ? x[0] : null, 2), v = o === null ? null : int((x as unknown[])[1], most(o))
      return o !== null && v !== null && frame.durs[o] ? [[o, v] as [number, number]] : []
    })
    const acts = frame.kind === 'lineup' && Array.isArray(t.acts) ? [...new Set((t.acts as unknown[]).filter(a => int(a, m.acts!.length - 1) !== null))] as number[] : []
    const flags: Flag[] = []
    if (ms < this.#floor(m, frame)) flags.push('SPEED')
    if (list.length > 12 || taps.length < Math.min(list.length, 12) || acts.length > 3 || total > ms + 2000 || here < 1000) flags.push('ODD')
    const fit = total > ms ? ms / total : 1      // one thing plays at a time, so it cannot add up to more than the visit
    return { ms, heard: heard.map(h => Math.round(h * fit)), taps, ...(acts.length && { acts: acts.slice(0, 3) }), ...(flags.length && { flags }) }
  }
  /** Under a third of what careful fans need is too fast. Until ten of them are here: a quarter of the material, three seconds at least. */
  #floor(m: Mkt, frame: Frame): number {
    const good = [...this.#takes.get(m.id) ?? []].filter(([id, t]) => !t.flags && takeScore(frame, t, this.#vote(id, m), false, false) >= GOOD).map(([, t]) => t.ms).sort((a, b) => a - b)
    return Math.max(3000, good.length < 10 ? frame.durs.reduce((a, b) => a + b, 0) / 4 : good[good.length >> 1] / 3)
  }

  #standing(f: Fan): Standing {
    const known = this.#standings.get(f.id)
    if (known) return known
    const scored: Scored[] = []
    let good = 0, detailed = 0
    for (const [id, all] of this.#takes) {
      const take = all.get(f.id)
      if (!take) continue
      const m = this.#markets.get(id)!, frame = this.#frame(m), o = this.#vote(f.id, m), hedged = this.#hedged(f.id, m)
      const score = takeScore(frame, take, o, this.#guesses.has(`${f.id} ${m.outcomes[o].id}`), hedged)
      scored.push({ score, share: share(frame, take), o, take, hedged })
      if (score >= GOOD) good++
      if (take.paid?.feedback) detailed++
    }
    const q = quality(scored), hit = (this.#byFan.get(f.id) ?? []).some(c => c.first && (this.#gain(c) ?? 0) > 0)
    const out = { scored, quality: q, weight: weight(q.score, !!f.info.out), good, detailed, hit, level: level({ good, detailed, quality: q.score, daily: !!f.info.daily, hit }) }
    this.#standings.set(f.id, out)
    return out
  }
  #stale(f?: Fan) { if (f) this.#standings.delete(f.id); else this.#standings.clear(); this.#results.clear() }

  /** Pays what a take has earned, once each, and writes it down. Nothing here looks at who turned out to be right. */
  #settle(f: Fan, m: Mkt) {
    this.#stale(f)
    const t = this.#takes.get(m.id)!.get(f.id)!, frame = this.#frame(m), o = this.#vote(f.id, m), guessed = this.#guesses.has(`${f.id} ${m.outcomes[o].id}`)
    const barred = (x: Fan) => { const q = this.#standing(x).quality.score; return !!x.info.out || (q !== null && q < 40) }
    const pay = (x: Fan, k: keyof typeof PAY) => { x.info.pulse = { ...x.info.pulse, [k]: (x.info.pulse?.[k] ?? 0) + PAY[k] } }
    const full = !!t.why?.length && t.change !== undefined && t.want !== undefined
    let host: Fan | null = null
    if (!barred(f) && takeScore(frame, { ...t, why: undefined, change: undefined, want: undefined }, o, guessed, this.#hedged(f.id, m)) >= GOOD) {
      if (!t.paid?.vote) { t.paid = { ...t.paid, vote: PAY.vote }; pay(f, frame.kind === 'lineup' ? 'lineup' : 'vote') }
      if (full && !t.paid?.feedback) { t.paid = { ...t.paid, feedback: PAY.feedback }; pay(f, 'feedback') }
      const day = dayOf(Date.now()), [last, streak] = f.info.daily ?? [0, 0]
      if (last !== day && !t.paid?.daily && m.id === this.#daily() && full && guessed && this.#all(frame, t) && moment(frame, t, o, guessed) && !t.flags && !this.#hedged(f.id, m)) {
        f.info.daily = [day, last === day - 1 ? streak + 1 : 1]
        t.paid = { ...t.paid, daily: PAY.daily }
        pay(f, 'daily')
      }
      if (f.parent && !f.info.paidUp) {
        f.info.paidUp = true
        const h = this.#fans.get(f.parent)!
        if ((h.info.invited ?? 0) < 5 && !barred(h)) { host = h; h.info.invited = (h.info.invited ?? 0) + 1; pay(h, 'invite'); this.#paid.push(h.code) }
      }
    }
    this.#stale(f)
    this.#tx(() => {
      this.#rows('insert or replace into takes values (?, ?, ?, ?)', f.id, m.id, JSON.stringify(t), this.#clock())
      for (const x of [f, host]) if (x) this.#rows('update fans set info = ? where id = ?', JSON.stringify(x.info), x.id)
    })
  }

  #feedback(fan: string, market: string, why: unknown, change: unknown, want: unknown) {
    const f = this.#fan(fan), m = this.#markets.get(market)
    if (!m) throw new Fail('NO_MARKET')
    if (m.winner) throw new Fail('CLOSED')
    const t = this.#takes.get(market)?.get(fan), kind = m.kind ?? 'plain', index = (v: unknown, n: number) => Number.isInteger(v) && (v as number) >= 0 && (v as number) < n
    if (!t || !Array.isArray(why) || why.length < 1 || why.length > 3 || new Set(why).size < why.length || !why.every(w => index(w, WHY[kind].length)) || !index(change, CHANGE[kind].length) || typeof want !== 'boolean') throw new Fail('BAD_REQUEST')
    if (t.why) return                          // the first answer stands
    this.#within(CALL_ROWS, 'LIMIT')
    Object.assign(t, { why: [...why].sort((a, b) => a - b), change, want })
    if (want) this.#intent(fan, market, true)
    this.#settle(f, m)
  }

  #save(f: Fan) { this.#rows('update fans set info = ? where id = ?', JSON.stringify(f.info), f.id); this.#stale(f) }

  #segment(fan: string, age: unknown, type: unknown) {
    const f = this.#fan(fan), ok = (v: unknown) => v === null || (Number.isInteger(v) && (v as number) >= 0 && (v as number) <= 3)
    if (!ok(age) || !ok(type)) throw new Fail('BAD_REQUEST')
    const turns = (this.#flips.get(`seg ${fan}`) ?? 0) + 1
    if (turns > 8) throw new Fail('LIMIT')
    this.#flips.set(`seg ${fan}`, turns)
    this.#within(CALL_ROWS, 'LIMIT')
    f.info.seg = [age as number | null, type as number | null]
    this.#save(f)
  }

  /** The question that counts as today's challenge: the host's choice, or the open ones in turn. */
  #daily(): string | null {
    const set = this.ctx.storage.kv.get<{ on: boolean; market: string | null }>('daily') ?? { on: true, market: null }
    const open = [...this.#markets.values()].filter(m => !m.winner && !m.early)
    return !set.on || !open.length ? null : (open.find(m => m.id === set.market) ?? open[dayOf(Date.now()) % open.length]).id
  }
  #rewards = (): Reward[] => this.ctx.storage.kv.get<Reward[]>('rewards') ?? REWARDS
  #left = (r: Reward) => r.stock - [...this.#claims.values()].filter(c => c.reward === r.id).length
  #wallet = (f: Fan) => Object.values(f.info.pulse ?? {}).reduce((a, b) => a + b, 0) - (f.info.spent ?? 0)

  #redeem(fan: string, id: string, adult: boolean) {
    const f = this.#fan(fan), r = this.#rewards().find(x => x.id === id), st = this.#standing(f)
    if (!r) throw new Fail('NO_REWARD')
    if (this.#wallet(f) < r.cost) throw new Fail('SHORT_PULSE')
    if (st.level < r.level) throw new Fail('LOW_LEVEL')
    if (!st.weight) throw new Fail('LOW_QUALITY')
    if (r.kind === 'early' && this.#mayEarly(f) || [...this.#claims.values()].some(c => c.fan === fan && c.reward === id)) throw new Fail('HAVE_IT')
    if (this.#left(r) <= 0) throw new Fail('SOLD_OUT')
    if (r.adult && (f.info.seg?.[0] === 0 || !(f.info.adult || adult))) throw new Fail('ADULT')
    this.#within(CALL_ROWS, 'LIMIT')
    let code = newClaim()
    while (this.#claims.has(code)) code = newClaim()
    const c: Claim = { code, fan, reward: id, at: this.#clock(), done: r.kind === 'early' }
    f.info.spent = (f.info.spent ?? 0) + r.cost
    if (r.adult) f.info.adult = true
    if (r.kind === 'early') f.info.early = true
    this.#tx(() => { this.#rows('insert into claims values (?, ?, ?, ?, ?)', code, fan, id, c.at, +c.done); this.#save(f) })
    this.#claims.set(code, c)
  }
  #handover(code: string) {
    const c = this.#claims.get(code.trim().toUpperCase())
    if (!c) throw new Fail('NO_CODE')
    if (c.done) throw new Fail('HAVE_IT')
    this.#rows('update claims set done = 1 where code = ?', c.code)
    c.done = true
    if (this.#rewards().find(r => r.id === c.reward)?.kind === 'lights') this.#lights = this.#fans.get(c.fan)!.handle
  }
  #named(handle: string): Fan {
    const f = [...this.#fans.values()].find(x => sameName(x.handle, handle))
    if (!f) throw new Fail('NO_FAN')
    return f
  }
  #desk(): Desk {
    const list = this.#rewards(), set = this.ctx.storage.kv.get<{ on: boolean; market: string | null }>('daily') ?? { on: true, market: null }, today = dayOf(Date.now())
    return {
      claims: [...this.#claims.values()].sort((a, b) => +a.done - +b.done || b.at - a.at).slice(0, 100)
        .map(c => ({ code: c.code, handle: this.#fans.get(c.fan)!.handle, title: list.find(r => r.id === c.reward)?.title ?? { en: 'Removed', ro: 'Scoasă' }, at: c.at, done: c.done })),
      fans: [...this.#fans.values()].map(f => ({ f, st: this.#standing(f) })).filter(x => x.st.scored.length)
        .sort((a, b) => a.st.quality.score! - b.st.quality.score!).slice(0, 50)
        .map(({ f, st }) => ({ handle: f.handle, sim: f.sim, quality: st.quality.score, takes: st.scored.length, flags: st.quality.flags, out: !!f.info.out })),
      rewards: list,
      daily: { ...set, done: [...this.#fans.values()].filter(f => f.info.daily?.[0] === today).length },
    }
  }

  #votes(m: Mkt): Results | null {
    const known = this.#results.get(m.id)
    if (known !== undefined) return known
    const frame = this.#frame(m), p = this.#prices(m)
    const votes: Vote[] = [...this.#takes.get(m.id) ?? []].map(([id, take]) => {
      const f = this.#fans.get(id)!, st = this.#standing(f), mine = st.scored.find(x => x.take === take)!
      return { o: mine.o, take, w: mine.score < 40 ? 0 : st.weight, seg: f.info.seg ?? null, flags: st.quality.flags, out: !!f.info.out, sim: f.sim }
    })
    const r = votes.length ? results(frame, votes, p.indexOf(Math.max(...p)), m.kind === 'lineup' ? m.outcomes.map(o => o.acts!) : undefined, m.acts?.length) : null
    if (r) r.verdict = gentle(r.verdict, !!m.real && [...this.#takes.get(m.id)!.keys()].some(id => this.#fans.get(id)!.sim))
    this.#results.set(m.id, r)
    return r
  }

  #guess(fan: string, outcome: string, pct: number) {
    if (!Number.isInteger(pct) || pct < 0 || pct > 100) throw new Fail('BAD_REQUEST')
    if (!this.#byFan.get(fan)?.some(c => c.outcome === outcome)) throw new Fail('BAD_REQUEST')
    const key = `${fan} ${outcome}`
    if (this.#guesses.has(key)) return        // first guess stands
    if (this.#find(outcome).m.winner) throw new Fail('CLOSED')
    this.#within(CALL_ROWS, 'LIMIT')
    this.#rows('insert into guesses values (?, ?, ?)', fan, outcome, pct)
    this.#guesses.set(key, pct)
    const m = this.#find(outcome).m
    if (this.#takes.get(m.id)?.has(fan)) this.#settle(this.#fan(fan), m)      // the guess is part of the daily challenge
  }

  /** name null: the host gives the fan a preset name again. */
  #rename(f: Fan, name: string | null) {
    if (name) {
      if (name === f.handle) return
      for (const h of this.#handles) if (h !== f.handle && sameName(h, name)) throw new Fail('NAME_TAKEN')
      const turns = (this.#flips.get(`name ${f.id}`) ?? 0) + 1
      if (turns > 8) throw new Fail('NAME_WAIT')
      this.#flips.set(`name ${f.id}`, turns)
      this.#within(CALL_ROWS, 'LIMIT')
    } else do name = newHandle(); while (this.#handles.has(name))
    this.#rows('update fans set handle = ? where id = ?', name, f.id)
    this.#handles.delete(f.handle); this.#handles.add(name)
    f.handle = name
  }

  #intent(fan: string, market: string, on: boolean) {
    this.#fan(fan)
    if (!this.#markets.has(market)) throw new Fail('NO_MARKET')
    const key = `${fan} ${market}`
    if (on === this.#intents.has(key)) return
    // The only change a fan can repeat for free, so it is the only one that needs a ceiling.
    const flips = (this.#flips.get(fan) ?? 0) + 1
    if (flips > 30) throw new Fail('BAD_REQUEST')
    this.#flips.set(fan, flips)
    this.#within(CALL_ROWS, 'LIMIT')
    if (on) { this.#rows('insert into intents values (?, ?)', fan, market); this.#intents.add(key) }
    else { this.#rows('delete from intents where fan = ? and market = ?', fan, market); this.#intents.delete(key) }
  }

  #me(id: string): Me {
    const f = this.#fan(id)
    const host = f.parent ? this.#fans.get(f.parent)! : null
    const hostCall = host && this.#byFan.get(host.id)?.findLast(c => c.first)
    const named = hostCall && this.#find(hostCall.outcome)
    const ranks = this.#ears()
    const closed = [...this.#markets.values()].filter(m => m.winner).length
    const at = ranks.findIndex(e => e.fan === f)
    const calls = this.#byFan.get(id) ?? []
    let friends = 0
    const st = this.#standing(f), mine = [...this.#claims.values()].filter(c => c.fan === id), today = dayOf(Date.now()), [day, streak] = f.info.daily ?? [0, 0]
    for (const k of this.#fans.values()) if (k.parent === id) friends++
    return {
      id, code: f.code, handle: f.handle, points: f.points, round: this.#info!.round, closed, friends,
      host: host && {
        handle: host.handle,
        call: hostCall && named ? { market: named.m.id, name: named.o.name, letter: named.o.letter, p: hostCall.p } : null,
      },
      // One entry per option backed: the first call sets the stamp, later ones add points.
      calls: calls.filter(c => c.first).reverse().map(c => {
        const same = calls.filter(x => x.outcome === c.outcome)
        return {
          no: c.no, market: c.market, outcome: c.outcome, p: c.p, at: new Date(c.at).toISOString(),
          points: same.reduce((a, x) => a + x.points, 0), worth: Math.floor(same.reduce((a, x) => a + x.shares, 0)),
          guessed: this.#guesses.has(`${id} ${c.outcome}`), gain: this.#gain(c),
        }
      }),
      intents: [...this.#markets.keys()].filter(m => this.#intents.has(`${id} ${m}`)),
      ear: at < 0 ? null : { score: ranks[at].score, brier: ranks[at].brier, rank: at + 1, of: ranks.length, n: ranks[at].n },
      pulse: { vote: 0, lineup: 0, feedback: 0, daily: 0, invite: 0, ...f.info.pulse, spent: f.info.spent ?? 0, left: this.#wallet(f) },
      level: st.level, quality: st.quality, seg: f.info.seg ?? null, early: this.#mayEarly(f), unlocked: this.#mayEarly(f) ? Object.fromEntries([...this.#markets.values()].filter(m => m.early && !m.winner).flatMap(m => m.outcomes.flatMap(o => (o.media ? [[o.id, o.media]] : [])))) : {},
      next: st.level > 2 ? null : { takes: [st.good, st.level ? 3 : 2], detailed: [st.detailed, st.level ? 2 : 0], quality: [st.quality.score ?? 0, [0, 75, 85][st.level]], daily: !!f.info.daily, hit: st.hit },
      daily: { market: this.#daily(), done: day === today, streak: day >= today - 1 ? streak : 0 },
      rewards: this.#rewards().map(r => { const c = mine.find(x => x.reward === r.id); return { ...r, left: this.#left(r), code: c?.code ?? null, done: !!c?.done || r.kind === 'early' && this.#mayEarly(f) } }),
      takes: Object.fromEntries([...this.#takes].flatMap(([market, all]) => {
        const t = all.get(id)
        if (!t) return []
        const m = this.#markets.get(market)!, crowd = this.#votes(m)
        return [[market, { score: st.scored.find(x => x.take === t)!.score, all: this.#all(this.#frame(m), t), paid: t.paid ?? {}, why: t.why, change: t.change, want: t.want, acts: t.acts, taps: t.taps, crowd: crowd && { heat: crowd.heat, peak: crowd.peak } }]]
      })),
    }
  }

  // ------------------------------------------------------------- scores

  /** Backing every option of a question is no opinion: it scores nothing and knew nothing first. */
  #hedged = (fan: string, m: Mkt) => this.#byFan.get(fan)!.filter(c => c.first && c.market === m.id).length === m.outcomes.length

  /** What a first call adds before averaging: 100 * (outcome - crowd probability). Null while open. */
  #gain(c: Call): number | null {
    const m = this.#markets.get(c.market)!
    return !m.winner ? null : this.#hedged(c.fan, m) ? 0 : 100 * (+(m.winner === c.outcome) - c.crowd)
  }

  #ears = () => (this.#ranks ??= this.#score())

  /**
   * The Brier score of a fan on one closed question: the squared distance between how
   * they split their points and what happened. 0 is perfect, 2 is all on the wrong one.
   */
  #brier(calls: Call[], m: Mkt): number {
    const on = (id: string) => calls.reduce((a, c) => a + (c.outcome === id ? c.points : 0), 0)
    const all = m.outcomes.reduce((a, o) => a + on(o.id), 0)
    return m.outcomes.reduce((a, o) => a + (on(o.id) / all - +(o.id === m.winner)) ** 2, 0)
  }

  /**
   * Golden Ears: sum(gain) / (n + 3), best first. A Brier score alone gives 0 to everyone who
   * picked the winner, early or late, so it is shown next to the rank and does not decide it.
   */
  #score(): Rank[] {
    const out: Rank[] = []
    for (const [id, calls] of this.#byFan) {
      const done = calls.filter(c => { const m = this.#markets.get(c.market)!; return c.first && m.winner && !this.#hedged(id, m) })
      if (!done.length) continue
      const closed = [...new Set(done.map(c => this.#markets.get(c.market)!))]
      const won = (c: Call) => this.#markets.get(c.market)!.winner === c.outcome
      const best = done.reduce((a, c) => (+won(c) - +won(a) || a.p - c.p) > 0 ? c : a)
      out.push({
        fan: this.#fans.get(id)!, n: done.length, hits: done.filter(won).length, first: done[0].no, best,
        score: done.reduce((a, c) => a + this.#gain(c)!, 0) / (done.length + 3),
        brier: closed.reduce((a, m) => a + this.#brier(calls, m), 0) / closed.length,
      })
    }
    return out.sort((a, b) => b.score - a.score || a.first - b.first)
  }

  /**
   * Echo: an invited fan is worth 1.0 for each question they call and 2.0 for each one they
   * would act on, shared by up to three people above them. Per question, not per call, so
   * cutting one stake into many earns nothing.
   */
  #spreaders() {
    const wants = new Map<string, number>()
    for (const k of this.#intents) { const f = k.split(' ')[0]; wants.set(f, (wants.get(f) ?? 0) + 1) }
    const sum = new Map<Fan, { direct: number; reach: number; score: number }>()
    for (const f of this.#fans.values()) {
      const chain: Fan[] = []
      for (let a = f.parent; a && chain.length < 20; a = chain.at(-1)!.parent) chain.push(this.#fans.get(a)!)
      const echo = new Set(this.#byFan.get(f.id)?.map(c => c.market)).size + 2 * (wants.get(f.id) ?? 0)
      chain.forEach((a, i) => {
        const s = sum.get(a) ?? { direct: 0, reach: 0, score: 0 }
        s.reach++
        if (!i) s.direct++
        s.score += creditWeight(i + 1, chain.length) * echo
        sum.set(a, s)
      })
    }
    return [...sum].sort(([a, x], [b, y]) => y.score - x.score || y.reach - x.reach || a.at - b.at)
  }

  #snapshot(slug: string): Snapshot {
    const info = this.#ready(slug)
    const fans = [...this.#fans.values()]
    const pick = (f: Fan) => { const c = this.#byFan.get(f.id)?.[0]; return c ? this.#find(c.outcome).o.letter : null }
    const guesses = new Map<string, number[]>()
    for (const [key, pct] of this.#guesses) { const o = key.split(' ')[1]; guesses.set(o, [...(guesses.get(o) ?? []), pct]) }

    const markets: Market[] = [...this.#markets.values()].map(m => {
      const r = this.#votes(m)
      const calls = this.#calls.filter(c => c.market === m.id)
      const firsts = calls.filter(c => c.first)
      const now = this.#prices(m)
      return {
        id: m.id, vertical: m.vertical, question: m.question, context: m.context, criterion: m.criterion,
        kind: m.kind ?? 'plain', ...(m.acts && { acts: m.acts }), ...(m.early && { early: true }), ...(m.pic && { pic: m.pic }), ...(m.real && { real: true }), pulse: r, voted: [r?.n ?? 0, r?.sim ?? 0],
        b: m.b, status: m.winner ? 'resolved' : 'open', winner: m.winner, opened: m.opened,
        outcomes: m.outcomes.map((o, i) => {
          const g = guesses.get(o.id) ?? []
          return {
            id: o.id, letter: o.letter, name: o.name, note: o.note, p: now[i], ...(o.media && { media: m.early && !m.winner ? { ...o.media, id: '' } : o.media }), ...(o.acts && { acts: o.acts }), ...(o.photo && { photo: o.photo }),
            backers: firsts.filter(c => c.outcome === o.id).length,
            guess: g.length ? g.reduce((a, x) => a + x, 0) / g.length / 100 : null, guesses: g.length,
          }
        }),
        firsts: !m.winner ? [] : firsts.filter(c => c.outcome === m.winner && !this.#hedged(c.fan, m)).sort((a, b) => a.p - b.p || a.no - b.no).slice(0, 3)
          .map(c => { const f = this.#fans.get(c.fan)!; return { handle: f.handle, sim: f.sim, p: c.p } }),
        history: calls.slice(-240).map(c => [c.at, ...c.probs.map(p => Math.round(p * 1e4) / 1e4)] as [number, number, number, number]),
      }
    })

    const events = [
      ...fans.slice(-8).map(f => ({ at: f.at, kind: 'join' as const, handle: f.handle, sim: f.sim, letter: null, p: null, via: f.parent ? this.#fans.get(f.parent)!.handle : null })),
      // One line per fan, the newest: somebody who answers five questions in a row would fill the list.
      ...[...new Map(this.#calls.slice(-60).map(c => [c.fan, c])).values()].map(c => {
        const f = this.#fans.get(c.fan)!
        return { at: c.at, kind: 'call' as const, handle: f.handle, sim: f.sim, letter: this.#find(c.outcome).o.letter, p: c.p, via: null }
      }),
    ].sort((a, b) => b.at - a.at || +(b.kind === 'call') - +(a.kind === 'call')).filter((e, i, all) => all.findIndex(x => x.handle === e.handle) === i).slice(0, 8)

    return {
      arena: slug, round: info.round, simAllowed: info.sim,
      kpi: {
        fans: fans.length, sim: fans.filter(f => f.sim).length, calls: this.#calls.length,
        points: this.#calls.reduce((a, c) => a + c.points, 0),
        invited: fans.filter(f => f.parent).length, callers: this.#byFan.size, wants: this.#intents.size,
      },
      markets, daily: this.#daily(),
      makers: fans.map(f => ({ f, pulse: this.#wallet(f) + (f.info.spent ?? 0) })).filter(x => x.pulse > 0 && this.#standing(x.f).weight > 0).sort((a, b) => b.pulse - a.pulse || a.f.at - b.f.at).slice(0, 5)
        .map(({ f, pulse }) => ({ handle: f.handle, code: f.code, sim: f.sim, pulse, level: this.#standing(f).level })),
      ticker: events.map(({ at: _, ...e }) => e),
      tree: fans.slice(-1000).map(f => ({ c: f.code, h: f.handle, s: f.sim, o: pick(f), p: f.parent ? this.#fans.get(f.parent)!.code : null })),
      spreaders: this.#spreaders().slice(0, 5).map(([f, s]) => ({ handle: f.handle, code: f.code, sim: f.sim, ...s, score: Math.round(s.score * 100) / 100 })),
      ears: this.#ears().filter(e => e.score > 0).slice(0, 5).map(e => {
        const { o } = this.#find(e.best.outcome)
        return { handle: e.fan.handle, code: e.fan.code, sim: e.fan.sim, n: e.n, hits: e.hits, score: Math.round(e.score * 10) / 10, brier: e.brier, best: { name: o.name, letter: o.letter, p: e.best.p } }
      }),
    }
  }

  // ------------------------------------------------------------- host

  #addMarket(n: NewMarket) {
    if (this.#markets.size >= MAX_MARKETS) throw new Fail('FULL')
    const { outcomes, won: _, ...info } = n
    if (info.kind === 'duel' && outcomes.length === 2) outcomes.push({ name: { en: 'Neither', ro: 'Niciuna' }, note: { en: 'both need work', ro: 'mai trebuie lucrat la amândouă' } })
    for (const o of outcomes) if (o.media?.src === 'file') {
      const type = typeOf(this.ctx.storage, o.media.id), want = { poster: 'image', hook: 'audio', teaser: 'video', duel: 'image video audio', lineup: '', plain: '' }[info.kind ?? 'plain']
      if (!type) throw new Fail('NO_FILE')
      if (!want.includes(type.split('/')[0])) throw new Fail('BAD_FILE')
      o.media = { ...o.media, type }
    }
    const m: Mkt = {
      ...info, id: crypto.randomUUID(), b: this.#info!.liquidity, opened: this.#clock(), winner: null,
      outcomes: outcomes.map((o, i) => ({ id: crypto.randomUUID(), letter: LETTERS[i], ...o, q: 0 })),
    }
    this.#tx(() => {
      this.#rows('insert into markets values (?, ?, ?, null)', m.id, this.#markets.size, JSON.stringify({ ...info, b: m.b, opened: m.opened }))
      for (const o of m.outcomes) this.#rows('insert into outcomes values (?, ?, ?, ?, 0)', o.id, m.id, o.letter, JSON.stringify({ name: o.name, note: o.note, media: o.media, acts: o.acts, photo: o.photo }))
    })
    this.#markets.set(m.id, m)
  }

  #resolve(market: string, winner: string) {
    const { m } = this.#find(winner)
    if (m.id !== market) throw new Fail('NO_MARKET')
    if (m.winner) throw new Fail('CLOSED')
    this.#rows('update markets set winner = ? where id = ?', winner, m.id)
    m.winner = winner
    this.#ranks = null
    this.#stale()
  }

  /** keep: open questions the host has added stay, with their files. The room's own set comes back in any case. */
  #reset(slug: string, liquidity: number, crowd = 0, keep = false) {
    const sim = preset(slug)?.sim ?? true, own = new Set(demo(slug).map(m => m.question.en))
    const added = !keep ? [] : [...this.#markets.values()].filter(m => !m.winner && !own.has(m.question.en)).map(({ id: _, b: __, opened: ___, winner: ____, outcomes, ...m }): NewMarket => ({ ...m, outcomes: outcomes.map(({ name, note, media, acts, photo }) => ({ name, note, media, acts, photo })) }))
    const round = (this.#info?.round ?? 0) + 1
    this.ctx.storage.kv.put('written', [this.#day, this.#written])
    this.#tx(() => {
      for (const t of TABLES) if (!added.length || t !== 'media') this.#rows(`drop table if exists ${t}`)
      this.#rows(SCHEMA + PULSE)
      this.#rows('insert into room values (1, ?, ?, ?)', round, liquidity, +sim)
    })
    this.#load()
    const set = demo(slug)
    // Half a minute between fans, so receipts and curves carry believable times.
    const start = Date.now() - crowd * 30_000
    if (crowd) dice.load(preset(slug)?.seed ?? 31)
    try {
      this.#clock = () => start
      for (const m of set) if (crowd || m.won === undefined) this.#addMarket(m)
      for (const m of added) this.#addMarket(m)
      // Second choice of the crowd wins last round, so being right early is worth something.
      const upset = new Map([...this.#markets.values()].flatMap((m, i) => (set[i]?.won === undefined ? [] : [[m, set[i].won!]])))
      for (let i = 0; i < crowd; i++) { this.#clock = () => start + i * 30_000; this.#simFan(0.6, upset) }
      // The desk opens with one reward to hand over and one done.
      if (crowd) {
        const rich = [...this.#fans.values()].filter(f => this.#wallet(f) >= 150 && this.#standing(f).weight > 0).slice(-2)
        // The host may have changed or used up the reward: then the desk opens empty.
        for (const f of rich) try { this.#redeem(f.id, 'lights', false) } catch (e) { if (!(e instanceof Fail)) throw e }
        const one = [...this.#claims.values()][0]
        if (one) { this.#handover(one.code); this.#lights = null }
      }
    } finally { this.#clock = Date.now; dice.free() }
    if (crowd) [...this.#markets.values()].forEach((m, i) => { const won = set[i]?.won; if (won !== undefined) this.#resolve(m.id, m.outcomes[won].id) })
  }

  /** One simulated fan joins and calls. They only invite each other and stay flagged. */
  #simStep() {
    if (!this.#info!.sim) throw new Fail('NO_SIM')
    this.#simFan(0)
  }

  /** every: chance that the fan also calls each other open question. */
  #simFan(every: number, upset = new Map<Mkt, number>()) {
    const sims = [...this.#fans.values()].filter(f => f.sim), first = [...this.#markets.keys()][0]
    // Favouring earlier fans gives a few big branches, like real sharing does.
    // The first four make one chain, so even a short run shows three levels of credit.
    const host = sims.length < 4 ? sims.at(-1) : dice.roll() < 0.82 ? sims[Math.floor(dice.roll() ** 2 * sims.length)] : null
    const open = [...this.#markets.values()].filter(m => !m.winner)
    const f = this.#join(crypto.randomUUID(), host?.code ?? null, true)
    if (!open.length) return
    const who = dice.roll(), joker = who > 0.85, light = !joker && who > 0.7
    const age = draw([0.15, 0.4, 0.3, 0.15]), follow = draw([0.25, 0.35, 0.3, 0.1]), young = age < 2
    if (!joker && dice.roll() < 0.9) f.info.seg = [age, follow]
    const main = dice.roll() < 0.5 ? open[0] : any(open)
    for (const m of open) {
      if (f.points < SURE[0]) break
      if (m !== main && dice.roll() >= every) continue
      const frame = this.#frame(m), sim = m.sim ?? {}, due = frame.durs.map(d => (frame.kind === 'poster' ? Math.min(d, 3000) : d)), all = due.reduce((x, y) => x + y, 0)
      // Each question leans another way, or every curve would look the same.
      const turn = upset.get(m) ?? [...m.question.en].length % 3, w = sim.w ?? [0, 1, 2].map(i => [0.32, 0.22, 0.46][(i - turn + 3) % 3])
      let o = joker && m.id === first ? 0 : draw(w.map((x, i) => x + (!joker && !upset.has(m) && i === (sim.lean?.[young ? 0 : 1] ?? (young ? (turn + 1) % 3 : turn)) ? 0.15 : 0)))
      const acts: number[] = []
      if (m.acts) {
        const pull = m.acts.map((_, i) => (sim.appeal?.[i] ?? 0.3) + ((young ? sim.young : sim.old)?.includes(i) ? 0.2 : 0))
        while (acts.length < (joker || light ? 1 : 1 + Math.ceil(dice.roll() * 2))) { const i = joker ? 0 : draw(pull); acts.push(i); pull[i] = 0 }
        const fits = (x: Out) => x.acts!.filter(i => acts.includes(i)).length + dice.roll() / 2
        if (!joker) o = m.outcomes.reduce((x, y, i) => (fits(y) > fits(m.outcomes[x]) ? i : x), 0)
      }
      const on = m.outcomes[o], favourite = w[o] === Math.max(...w)
      this.#place(f.id, on.id, any((joker ? [50] : light ? [50, 150] : [50, 150, 150, 300]).filter(x => x <= f.points)), crypto.randomUUID())
      if (!joker) this.#guess(f.id, on.id, any([10, 30, 30, 50]))
      if (dice.roll() < 0.35) this.#intent(f.id, m.id, true)

      const tap = (i: number): [number, number][] => (!frame.durs[i] ? [] : [[i, frame.kind === 'poster' ? draw(sim.zones?.[i] ?? Array(12).fill(1)) : clampMs(((sim.peak?.[i] ?? 4) + wobble() * 0.6) * 1000, frame.durs[i] * 0.84)]])
      const seen = frame.durs[o] ? o : any([0, 1])
      const take: Kept = {
        ms: Math.round((joker ? 1000 + dice.roll() * 1000 : (all || 8000) * (light ? 0.5 + dice.roll() * 0.3 : 1.2 + dice.roll() * 0.4))),
        heard: due.map((d, i) => Math.round(joker ? (i ? 0 : Math.min(d, dice.roll() * 1500)) : light ? (i === seen ? d * (0.4 + dice.roll() * 0.3) : 0) : d * (0.85 + dice.roll() * 0.15))),
        taps: !all || joker ? [] : light ? (dice.roll() < 0.5 ? tap(seen) : []) : [...tap(seen), ...(dice.roll() < 0.3 ? tap((seen + 1) % 3) : [])],
        ...(acts.length && { acts }),
      }
      if (take.ms < this.#floor(m, frame)) take.flags = ['SPEED']
      if (!joker && (!light || dice.roll() < 0.2) && dice.roll() < 0.8) {
        const kind = frame.kind, tags = LIKELY[kind][favourite ? 0 : 1], some = new Set<number>()
        const pull = WHY[kind].map((_, i) => (tags.slice(0, 2).includes(i) ? 3 : 1))
        for (let n = 1 + Math.floor(dice.roll() * 3); n > 0; n--) some.add(draw(pull))
        take.why = [...some].sort((x, y) => x - y)
        if (!light) { take.change = draw(CHANGE[kind].map((_, i) => (i === tags[2] ? 3 : 1))); take.want = dice.roll() < (sim.yes?.[o] ?? 0.45) + (follow ? 0 : 0.2) }
      }
      this.#keepTake(m.id, f.id, take)
      this.#settle(f, m)
    }
  }

  // ------------------------------------------------------------- entry points

  /** Runs one action start to finish. Returns the refusal code instead of throwing it across the wire. */
  run(slug: string, action: string, fan: string, body: Record<string, unknown>): { ok: unknown } | { refused: string } {
    try {
      this.#ready(slug)
      const s = (k: string) => { const v = body[k]; if (typeof v !== 'string' || v.length > 64) throw new Fail('BAD_REQUEST'); return v }
      let ok: unknown = { ok: true }
      switch (action) {
        case 'me': return { ok: this.#me(fan) }
        case 'snapshot': return { ok: this.#snapshot(slug) }
        case 'join':
          if (!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(s('id'))) throw new Fail('BAD_REQUEST')
          ok = this.#me(this.#join(s('id'), typeof body.ref === 'string' ? body.ref : null, false).id); break
        case 'call': {
          const f = this.#fan(fan), { m } = this.#find(s('outcome'))
          this.#place(fan, s('outcome'), body.points as number, s('request'), body.take === undefined ? undefined : this.#readTake(f, m, body.take)); ok = this.#me(fan); break
        }
        case 'feedback': this.#feedback(fan, s('market'), body.why, body.change, body.want); ok = this.#me(fan); break
        case 'seg': this.#segment(fan, body.age, body.type); ok = this.#me(fan); break
        case 'redeem': this.#redeem(fan, s('reward'), body.adult === true); ok = this.#me(fan); break
        case 'desk': return { ok: this.#desk() }
        case 'handover': this.#handover(s('code')); break
        case 'rewards': this.ctx.storage.kv.put('rewards', body.rewards as Reward[]); break
        case 'daily':
          if (body.market !== null && !this.#markets.has(s('market'))) throw new Fail('NO_MARKET')
          this.ctx.storage.kv.put('daily', { on: body.on === true, market: body.market as string | null }); break
        case 'exclude': { const f = this.#named(s('handle')); if (body.out === true) f.info.out = true; else delete f.info.out; this.#save(f); this.#stale(); break }
        case 'guess': this.#guess(fan, s('outcome'), body.pct as number); ok = this.#me(fan); break
        case 'intent': this.#intent(fan, s('market'), body.on === true); ok = this.#me(fan); break
        case 'rename': {
          const name = cleanName(body.name)
          if (!name) throw new Fail('NAME_BAD')
          this.#rename(this.#fan(fan), name); ok = this.#me(fan); break
        }
        case 'unname': {
          const f = this.#named(s('handle'))
          this.#rename(f, null); ok = { handle: f.handle }; break
        }
        case 'resolve': this.#resolve(s('market'), s('winner')); break
        case 'market': this.#addMarket(body as unknown as NewMarket); break
        case 'sim': this.#simStep(); break
        default: throw new Fail('BAD_REQUEST')
      }
      this.ctx.waitUntil(this.#changed(slug))
      return { ok }
    } catch (e) {
      if (e instanceof Fail) return { refused: e.message }
      this.#load()                            // memory may be ahead of disk: go back to the truth
      throw e
    }
  }

  #key() {
    let key = this.ctx.storage.kv.get<string>('door')
    if (!key) this.ctx.storage.kv.put('door', key = newKey())
    return key
  }
  /** Writes a code down as used, with the ticket it gave. Null if somebody else used it: the phone that did gets the same ticket again when the answer got lost. Survives a reset of the room. */
  #spend(code: string, by = '', gives = ''): string | null {
    this.#within(JOIN_ROWS, 'FULL')
    this.#rows('create table if not exists spent (code text primary key, by text not null, at integer not null) without rowid')
    const was = this.#rows('select by from spent where code = ?', code)[0]
    if (was) { const [who, ticket] = (was.by as string).split(' '); return by !== '' && who === by && ticket ? ticket : null }
    this.#rows('delete from spent where at < ?', Date.now() - 2 * 864e5)
    this.#rows('insert into spent values (?, ?, ?)', code, `${by} ${gives}`, Date.now())
    return gives
  }

  /** The code on the big screen, a fan's invitation, or a code handed in at the door. */
  async door(slug: string, action: string, fan: string, body: Record<string, unknown>): Promise<{ ok: unknown } | { refused: string }> {
    try {
      this.#ready(slug)
      const key = this.#key(), now = Date.now()
      if (action === 'code') return { ok: { code: await roomCode(key, now), left: left(now) } }
      if (action === 'invite') {
        const f = this.#fan(fan)
        return { ok: { code: body.link === true ? await linkCode(key, f.code, now) : await friendCode(key, f.code, now), left: left(now) } }
      }
      const code = typeof body.code === 'string' && body.code.length <= 64 ? body.code : ''
      const is = await readCode(key, code, now)
      if (!is) throw new Fail('CODE_OLD')
      const fresh = await newTicket(key, is.fan, now)
      const ticket = is.once ? this.#spend(code, /^[0-9a-f-]{36}$/.test(String(body.id)) ? String(body.id) : '', fresh) : fresh
      if (!ticket) throw new Fail('CODE_USED')
      return { ok: { ticket } }
    } catch (e) {
      if (e instanceof Fail) return { refused: e.message }
      throw e
    }
  }

  /** trusted: the host's own test run. human: the bot check is passed or switched off. */
  async enter(slug: string, body: Record<string, unknown>, trusted: boolean, human: boolean): Promise<{ ok: unknown } | { refused: string }> {
    if (typeof body.id === 'string' && this.#fans.has(body.id)) return this.run(slug, 'me', body.id, {})
    if (trusted) return this.run(slug, 'join', '', body)
    const ticket = typeof body.ticket === 'string' && body.ticket.length <= 64 ? body.ticket : ''
    const is = ticket ? await readTicket(this.#key(), ticket, Date.now()) : null
    if (!is && preset(slug)?.door) return { refused: 'NEED_CODE' }
    if (!human) return { refused: 'BOT' }
    try { if (is && this.#spend(ticket) === null) return { refused: 'CODE_USED' } }
    catch (e) { if (e instanceof Fail) return { refused: e.message }; throw e }
    return this.run(slug, 'join', '', { id: body.id, ref: is?.fan })
  }

  upload(slug: string, bytes: ArrayBuffer): { ok: unknown } | { refused: string } {
    try { this.#ready(slug) } catch (e) { if (e instanceof Fail) return { refused: e.message }; throw e }
    const r = save(this.ctx.storage, bytes)
    return typeof r === 'string' ? { refused: r } : { ok: r }
  }
  media(id: string, range: string | null): Slice | 'RANGE' | null { return load(this.ctx.storage, id, range) }

  /** Wipes the room, or creates it. crowd: start again with the simulated opening crowd. */
  reset(slug: string, liquidity: number, crowd: boolean, keep: boolean): { ok: unknown } | { refused: string } {
    // A crowd writes about 300 rows a question. Refuse before anything is wiped, not halfway through.
    if (crowd) try { this.#within(JOIN_ROWS - 300 * MAX_MARKETS, 'LIMIT') } catch (e) { return { refused: (e as Error).message } }
    this.#reset(slug, liquidity, crowd && preset(slug)?.sim !== false ? preset(slug)?.crowd ?? 60 : 0, keep && !crowd)
    this.ctx.waitUntil(this.#changed(slug))
    return { ok: { ok: true } }
  }

  /** Bursts collapse into one push per 200 ms. */
  async #changed(slug: string): Promise<void> {
    if (this.#queued) return
    this.#queued = true
    await scheduler.wait(200)
    this.#queued = false
    const snap = { ...this.#snapshot(slug), paid: this.#paid.splice(0), ...(this.#lights && { lights: this.#lights }) }
    this.#lights = null
    for (const view of ['fan', 'stage'] as const) {
      const sockets = this.ctx.getWebSockets(view)
      if (!sockets.length) continue
      const text = render(snap, view)
      for (const ws of sockets) try { ws.send(text) } catch { /* closing */ }
    }
  }

  async fetch(req: Request): Promise<Response> {
    const url = new URL(req.url)
    const view: View = url.searchParams.get('view') === 'stage' ? 'stage' : 'fan'
    const slug = url.searchParams.get('arena')!
    const [client, server] = Object.values(new WebSocketPair())
    this.ctx.acceptWebSocket(server, [view])
    try { server.send(render(this.#snapshot(slug), view)) }
    catch (e) {
      if (!(e instanceof Fail)) throw e
      server.send(JSON.stringify({ error: e.message }))
      server.close(1000, e.message)
    }
    return new Response(null, { status: 101, webSocket: client })
  }

  webSocketMessage() { /* clients only listen */ }
  webSocketClose(ws: WebSocket) { try { ws.close() } catch { /* already closed */ } }
}
