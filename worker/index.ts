import type { Desk, Lang, Snapshot } from '../shared/game.ts'
import { ask } from './ask.ts'
import { KINDS, REWARDS, videoId, type Kind, type Media, type Reward } from '../shared/pulse.ts'
import { brief } from './brief.ts'
import { MAX_UPLOAD, type Slice } from './media.ts'
import { Fail, Room as Base } from './room.ts'
import { preset } from './rooms.ts'
import { task } from './tasks.ts'

const TRIES = 30, PAUSE = 10 * 60_000

/** A room. One more object, '#pins', is no room: it counts wrong host PINs for all of them. */
export class Room extends Base {
  /** Counts a wrong PIN. True while the address has to wait: 10 minutes after the last of its TRIES. A right PIN does not clear the count, or the host's own phone would clear it for a guesser on the same Wi-Fi. */
  guard(who: string, wrong: boolean): boolean {
    const now = Date.now(), kept = this.ctx.storage.kv.get<[who: string, n: number, last: number][]>('pins') ?? []
    const n = kept.find(x => x[0] === who && now - x[2] < PAUSE)?.[1] ?? 0
    // ponytail: one list, the 2,000 latest addresses. A row for each, if somebody ever guesses from more.
    if (wrong && n < TRIES) this.ctx.storage.kv.put('pins', [...kept.filter(x => x[0] !== who && now - x[2] < PAUSE), [who, n + 1, now]].slice(-2000))
    return n >= TRIES
  }
}

const STATUS: Record<string, number> = {
  NO_ARENA: 404, NO_FAN: 404, NO_MARKET: 404, CLOSED: 409, SHORT: 409, FULL: 429, LIMIT: 429,
  BAD_POINTS: 400, BAD_REQUEST: 400, NO_SIM: 403, BOT: 403, BAD_PIN: 401,
  CODE_OLD: 410, CODE_USED: 409, NEED_CODE: 403, NAME_BAD: 400, NAME_TAKEN: 409, NAME_WAIT: 429,
  LOCKED: 403, NO_REWARD: 404, SHORT_PULSE: 409, LOW_LEVEL: 403, LOW_QUALITY: 403, SOLD_OUT: 409, HAVE_IT: 409, ADULT: 403, NO_CODE: 404, NO_RIGHTS: 400,
  NO_FILE: 404, NO_VIDEO: 404, BAD_FILE: 415, BIG_FILE: 413, NO_SPACE: 507,
}

async function pinOk(env: Env, given: string | null, ip: string | null): Promise<boolean> {
  if (!env.ADMIN_PIN || !given) return false
  const hash = (s: string) => crypto.subtle.digest('SHA-256', new TextEncoder().encode(s))
  // Of an IPv6 address the first half counts, because one line has all of the second. Only a hash of it is stored.
  const net = ip?.includes(':') ? ip.split('::')[0].split(':').slice(0, 4).join(':') : ip
  const [a, b, who] = await Promise.all([hash(given), hash(env.ADMIN_PIN), hash(`${env.ADMIN_PIN} ${net}`)]), ok = crypto.subtle.timingSafeEqual(a, b)
  const pins = env.ROOM.get(env.ROOM.idFromName('#pins'), { locationHint: 'eeur' }) as unknown as Room
  return !(await pins.guard(String(new Uint8Array(who, 0, 8)), !ok)) && ok
}

/** Cloudflare Turnstile. Anything unexpected counts as a no. */
async function isHuman(env: Env, token: unknown, ip: string | null): Promise<boolean> {
  if (typeof token !== 'string' || !token || token.length > 2048) return false
  try {
    const r = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST', signal: AbortSignal.timeout(8_000),
      body: new URLSearchParams({ secret: env.TURNSTILE_SECRET!, response: token, ...(ip && { remoteip: ip }) }),
    })
    const out = await r.json() as { success: boolean; action?: string; hostname?: string }
    return out.success === true && out.action === 'join' && (env.TURNSTILE_HOSTNAMES ?? '').split(',').includes(out.hostname ?? '')
  } catch { return false }
}

const text = (v: unknown, max: number): string => {
  if (typeof v !== 'string' || !v.trim() || v.length > max) throw new Fail('BAD_REQUEST')
  return v.trim()
}
/** Either language may be left out; the other one is used for both. */
const both = (v: unknown, max: number) => {
  const o = (v ?? {}) as { en?: unknown; ro?: unknown }
  const en = text(o.en || o.ro, max)
  return { en, ro: o.ro ? text(o.ro, max) : en }
}

type Loose = Record<string, unknown>
const list = (v: unknown, min: number, max: number) => { if (!Array.isArray(v) || v.length < min || v.length > max) throw new Fail('BAD_REQUEST'); return v as any[] }
const whole = (v: unknown, lo: number, hi: number) => { if (!Number.isInteger(v) || (v as number) < lo || (v as number) > hi) throw new Fail('BAD_REQUEST'); return v as number }
const media = (v: unknown): Media => {
  const m = (v ?? {}) as Loose
  if (m.src === 'yt') {
    if (!/^[\w-]{11}$/.test(String(m.id))) throw new Fail('BAD_REQUEST')
    return { src: 'yt', id: String(m.id), from: whole(m.from ?? 0, 0, 36_000_000), dur: whole(m.dur, 5000, 30_000), ...(typeof m.by === 'string' && m.by.trim() && { by: m.by.trim().slice(0, 60) }), ...(m.tall === true && { tall: true as const }) }
  }
  if (m.src !== 'code' && m.src !== 'file') throw new Fail('BAD_REQUEST')
  return { src: m.src, id: text(m.id, 40), dur: whole(m.dur, 1000, 60_000) }
}
/** A picture of ours or a still of a video, by the names src/stage.ts knows. Anything else is left out. */
const photo = (v: unknown) => (typeof v === 'string' && /^(real\/[a-z0-9-]{1,40}|yt:[\w-]{11}(:(\d|tall\d?))?)$/.test(v) ? { photo: v } : {})
/** Rewards a host makes are theirs to hand over; the two the app delivers itself keep their kind.
 *  The top level needs a forecast that came true, so no reward may ask for it: rewards are for contribution only. */
const reward = (v: unknown): Reward => {
  const r = (v ?? {}) as Loose, own = REWARDS.find(x => x.id === r.id)
  return {
    id: own?.id ?? (typeof r.id === 'string' && /^[0-9a-f-]{36}$/.test(r.id) ? r.id : crypto.randomUUID()), kind: own?.kind ?? 'host',
    title: both(r.title, 40), cost: whole(r.cost, 0, 5000), level: whole(r.level, 0, 2), stock: whole(r.stock, 0, 999), adult: own ? own.adult : r.adult !== false,
  }
}

async function api(req: Request, env: Env): Promise<unknown> {
  const url = new URL(req.url)
  const [, , arena, action, sub] = url.pathname.split('/')
  if (!/^[a-z0-9-]{2,24}$/.test(arena ?? '')) throw new Fail('NO_ARENA')
  const room = env.ROOM.get(env.ROOM.idFromName(arena), { locationHint: 'eeur' })

  if (action === 'live') {
    if (req.headers.get('upgrade') !== 'websocket') throw new Fail('BAD_REQUEST')
    return room.fetch(new Request(`${url.origin}/?arena=${arena}&view=${url.searchParams.get('view')}`, req))
  }

  type Answer<T> = { ok: T } | { refused: string }
  const open = <T,>(r: Answer<T>): T => { if ('refused' in r) throw new Fail(r.refused); return r.ok }
  const fan = req.headers.get('authorization')?.replace('Bearer ', '') ?? ''
  const run = async <T,>(what: string, body: Record<string, unknown> = {}) => open(await room.run(arena, what, fan, body) as Answer<T>)
  const host = () => pinOk(env, req.headers.get('x-admin-pin'), req.headers.get('cf-connecting-ip'))

  if (action === 'me' && req.method === 'GET') return run('me')
  if (action === 'code' && req.method === 'GET') {
    // Where a code is needed to get in, only the host's own screen shows it.
    if (preset(arena)?.door && !(await host())) throw new Fail('BAD_PIN')
    return open(await room.door(arena, 'code', '', {}) as Answer<object>)
  }
  if (action === 'media' && req.method === 'GET') {
    const r = await room.media(sub ?? '', req.headers.get('range')) as Slice | 'RANGE' | null
    if (!r) throw new Fail('NO_FILE')
    if (r === 'RANGE') return new Response(null, { status: 416 })
    const part = req.headers.has('range')
    return new Response(r.data, {
      status: part ? 206 : 200,
      headers: {
        'content-type': r.type, 'accept-ranges': 'bytes', 'cache-control': 'private, max-age=86400, immutable',
        'x-content-type-options': 'nosniff', 'content-security-policy': "default-src 'none'; sandbox",
        ...(part && { 'content-range': `bytes ${r.from}-${r.to}/${r.size}` }),
      },
    })
  }
  if (req.method !== 'POST') throw new Fail('BAD_REQUEST')
  if (action === 'admin' && sub === 'media') {
    // The file itself is the body. The length is checked before anything is read.
    if (!(await host())) throw new Fail('BAD_PIN')
    if (url.searchParams.get('rights') !== '1') throw new Fail('NO_RIGHTS')      // the host says: I may use this file
    if (!(Number(req.headers.get('content-length')) <= MAX_UPLOAD)) throw new Fail('BIG_FILE')
    const bytes = await req.arrayBuffer()
    if (bytes.byteLength > MAX_UPLOAD) throw new Fail('BIG_FILE')
    return open(await room.upload(arena, bytes) as Answer<object>)
  }
  const body = await req.json().catch(() => null) as Record<string, unknown> | null
  if (!body || typeof body !== 'object') throw new Fail('BAD_REQUEST')
  if (action === 'invite' || action === 'claim') return open(await room.door(arena, action, fan, body) as Answer<object>)
  if (action === 'join') {
    // New fans hand in a code and prove they are people. A phone asking again for a fan
    // it already has does neither, and neither does the host's own test run.
    const trusted = await host(), off = !env.TURNSTILE_SECRET
    const r = await room.enter(arena, body, trusted, off) as Answer<object>
    if (!('refused' in r) || r.refused !== 'BOT') return open(r)
    if (!(await isHuman(env, body.token, req.headers.get('cf-connecting-ip')))) {
      return Response.json({ error: 'BOT', sitekey: env.TURNSTILE_SITEKEY }, { status: 403 })
    }
    return open(await room.enter(arena, body, false, true) as Answer<object>)
  }
  if (['call', 'guess', 'intent', 'rename', 'feedback', 'seg', 'redeem'].includes(action)) return run(action, body)
  if (action !== 'admin') throw new Fail('BAD_REQUEST')

  if (!(await host())) throw new Fail('BAD_PIN')
  switch (sub) {
    case 'check': return { ok: true }
    case 'resolve': case 'sim': case 'unname': case 'desk': case 'handover': case 'daily': case 'exclude': return run(sub, body)
    case 'rewards': {
      if (!Array.isArray(body.rewards) || body.rewards.length > 6) throw new Fail('BAD_REQUEST')
      return run('rewards', { rewards: body.rewards.map(reward) })
    }
    case 'reset':
      return open(await room.reset(arena, Math.min(9000, Math.max(500, Number(body.liquidity) || 1200)), body.crowd === true, body.keep === true) as Answer<object>)
    case 'market': {
      const outcomes = (Array.isArray(body.outcomes) ? body.outcomes : []) as Record<string, unknown>[], kind = (body.kind ?? 'plain') as Kind
      if (!KINDS.includes(kind) || outcomes.length !== (kind === 'duel' ? 2 : 3) || !['music', 'film', 'festival', 'brand'].includes(String(body.vertical))) throw new Fail('BAD_REQUEST')
      const acts = kind === 'lineup' ? list(body.acts, 5, 12).map(a => ({ name: both(a.name, 24), tag: both(a.tag, 24), look: whole(a.look ?? 0, 0, 15), ...(a.clip && { clip: media(a.clip) }), ...((a.home === 'ro' || a.home === 'int') && { home: a.home as 'ro' | 'int' }), ...photo(a.photo) })) : undefined
      const sets = outcomes.map(o => (acts ? list(o.acts, 3, 3).map(i => whole(i, 0, acts.length - 1)).sort((x, y) => x - y) : undefined))
      if (acts && (sets.some(s => new Set(s).size < 3) || new Set(sets.map(String)).size < 3)) throw new Fail('BAD_REQUEST')
      return run('market', {
        vertical: body.vertical, question: both(body.question, 80), context: both(body.context, 120), criterion: both(body.criterion, 60),
        ...(kind !== 'plain' && { kind }), ...(acts && { acts }), ...(body.early === true && { early: true }), ...([...outcomes.map(o => o?.media as Loose | undefined), ...(acts ?? []).map(a => a.clip)].some(c => c?.src === 'yt') && { real: true }),
        outcomes: outcomes.map((o, i) => ({
          name: both(o?.name, 28), note: both(o?.note, 60), ...(acts && { acts: sets[i] }),
          ...(['hook', 'teaser', 'poster', 'duel'].includes(kind) && { media: media(o?.media) }),
        })),
      })
    }
    case 'video': {
      // YouTube itself says whether a video exists and may be shown elsewhere. Asked for as a short, it also says which videos stand upright.
      const id = videoId(text(body.link, 300))
      if (!id) throw new Fail('NO_VIDEO')
      const r = await fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(`https://www.youtube.com/shorts/${id}`)}`, { signal: AbortSignal.timeout(6_000) }).catch(() => null)
      const v = r?.ok ? await r.json().catch(() => null) as { title?: string; author_name?: string; width?: number; height?: number } | null : null
      if (!v?.title) throw new Fail('NO_VIDEO')
      return { id, title: v.title.slice(0, 120), by: (v.author_name ?? '').slice(0, 60), tall: (v.height ?? 0) > (v.width ?? 0) }
    }
    case 'brief':
      return brief(env, await run<Snapshot>('snapshot'), String(body.market), (body.lang === 'ro' ? 'ro' : 'en') as Lang)
    case 'ask':
      text(body.question, 400)
      return ask(env, await run<Snapshot>('snapshot'), arena, body)
    case 'task':
      return task(env, await run<Snapshot>('snapshot'), body, body.task === 'reward' ? (await run<Desk>('desk')).rewards : [])
    default: throw new Fail('BAD_REQUEST')
  }
}

export default {
  async fetch(req, env) {
    try {
      const out = await api(req, env)
      return out instanceof Response ? out : Response.json(out, { headers: { 'cache-control': 'no-store' } })
    } catch (e) {
      const code = e instanceof Fail ? e.message : 'OOPS'
      if (code === 'OOPS') console.error(e)
      return Response.json({ error: code }, { status: STATUS[code] ?? 500 })
    }
  },
} satisfies ExportedHandler<Env>
